#[repr(C)]
struct Info {
    size: u32,
    major: u32,
    minor: u32,
    build: u32,
    platform: u32,
    service_pack: [u16; 128],
}

pub fn build() -> Option<u32> {
    #[link(name = "ntdll")]
    unsafe extern "system" {
        fn RtlGetVersion(info: *mut Info) -> i32;
    }
    let mut info = Info {
        size: size_of::<Info>() as u32,
        major: 0,
        minor: 0,
        build: 0,
        platform: 0,
        service_pack: [0; 128],
    };
    // SAFETY: the structure has the layout and the size that the call expects.
    (unsafe { RtlGetVersion(&mut info) } == 0).then_some(info.build)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn says_the_number_of_the_system() {
        assert!(build().is_some_and(|number| number >= 17_763));
    }
}
