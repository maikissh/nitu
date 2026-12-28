import { existsSync } from 'node:fs';
import { request } from 'node:http';

export default function (pi) {
  const address = process.env.NITU_HOOK_ADDRESS;
  const code = process.env.NITU_HOOK_CODE;
  if (!address || !code) {
    return;
  }
  let queue = Promise.resolve();
  let failed = false;
  const notify = (name, ctx, extra) => {
    const file = ctx?.sessionManager.getSessionFile();
    const body = JSON.stringify({ hook_event_name: name, session_file: file, ...extra });
    queue = queue.then(() => post(address, code, body));
  };
  const working = (name) => (_event, ctx) => {
    notify(name, ctx);
  };

  pi.on('session_start', (event, ctx) => {
    if (event.reason === 'new') {
      notify('SessionEnd', null, { reason: 'clear' });
    } else if (existsSync(ctx.sessionManager.getSessionFile() ?? '')) {
      notify('SessionStart', ctx);
    }
  });
  pi.on('before_agent_start', working('UserPromptSubmit'));
  pi.on('agent_start', working('UserPromptSubmit'));
  pi.on('tool_call', working('PreToolUse'));
  pi.on('tool_execution_end', working('PostToolUse'));
  pi.on('ui_prompt_start', working('PermissionRequest'));
  pi.on('ui_prompt_end', (_event, ctx) => {
    notify(ctx.isIdle() ? 'Interrupt' : 'PostToolUse', ctx);
  });
  pi.on('agent_end', (event) => {
    const answer = event.messages.findLast((message) => message.role === 'assistant');
    failed = answer?.stopReason === 'error';
  });
  pi.on('agent_settled', (event, ctx) => {
    notify(event.aborted ? 'Interrupt' : failed ? 'StopFailure' : 'Stop', ctx);
  });
}

function post(address, code, body) {
  return new Promise((done) => {
    const headers = { Authorization: `Bearer ${code}`, 'Content-Length': Buffer.byteLength(body) };
    const sent = request(`http://${address}`, { method: 'POST', headers, timeout: 1500 }, (answer) =>
      answer.resume(),
    );
    sent.on('timeout', () => sent.destroy());
    sent.on('error', () => undefined);
    sent.on('close', done);
    sent.end(body);
  });
}
