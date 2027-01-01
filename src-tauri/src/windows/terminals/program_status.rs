use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use crate::terminals::pty::{Output, Terminals};

const QUERY: &[u8] = b"\x1b]7501;?";
const ANSWER: &str = "\x1b]7501;?\x1b\\";
const EVERY: Duration = Duration::from_millis(8);
const AT_MOST: Duration = Duration::from_secs(15);

#[derive(Default)]
pub struct Question {
    over: Arc<AtomicBool>,
    tail: Vec<u8>,
}

impl Question {
    pub fn watch(&mut self, message: &Output) {
        if self.over.load(Ordering::SeqCst) {
            return;
        }
        let over = match message {
            Output::Data(bytes) => {
                self.tail.extend_from_slice(bytes);
                let asked = self.tail.windows(QUERY.len()).any(|part| part == QUERY);
                let kept = self.tail.len().min(QUERY.len() - 1);
                self.tail.drain(..self.tail.len() - kept);
                asked
            }
            Output::Exit(_) => true,
        };
        if over {
            self.over.store(true, Ordering::SeqCst);
        }
    }

    pub fn answer_ahead(over: Arc<AtomicBool>, terminals: Terminals, id: u32) {
        let answer = as_keys(ANSWER);
        thread::spawn(move || {
            let deadline = Instant::now() + AT_MOST;
            while !over.load(Ordering::SeqCst) && Instant::now() < deadline {
                if terminals.write(id, answer.clone()).is_err() {
                    break;
                }
                thread::sleep(EVERY);
            }
        });
    }

    pub fn over(&self) -> Arc<AtomicBool> {
        self.over.clone()
    }
}

fn as_keys(text: &str) -> Vec<u8> {
    text.encode_utf16()
        .map(|unit| format!("\x1b[0;0;{unit};1;0;1_"))
        .collect::<String>()
        .into_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asked(chunks: &[&[u8]]) -> bool {
        let mut question = Question::default();
        for chunk in chunks {
            question.watch(&Output::Data(chunk.to_vec()));
        }
        question.over().load(Ordering::SeqCst)
    }

    #[test]
    fn notices_the_question_even_when_it_arrives_in_pieces() {
        assert!(asked(&[b"\x1b[?u\x1b]7501;?\x07"]));
        assert!(asked(&[b"one\x1b]75", b"01", b";?\x07"]));
        assert!(!asked(&[b"\x1b]7501;state=idle\x07"]));
    }

    #[test]
    fn stops_when_the_program_ends() {
        let mut question = Question::default();
        question.watch(&Output::Exit(0));

        assert!(question.over().load(Ordering::SeqCst));
    }

    #[test]
    fn writes_every_character_as_a_key() {
        assert_eq!(as_keys("\x1b]"), b"\x1b[0;0;27;1;0;1_\x1b[0;0;93;1;0;1_");
    }
}
