import { request } from 'node:http';

export const name = 'nitu-notices';

export function apply(ctx) {
  const address = process.env.NITU_HOOK_ADDRESS;
  const code = process.env.NITU_HOOK_CODE;
  if (!address || !code) {
    return;
  }
  let queue = Promise.resolve();
  const notify = (hook_event_name, session) => {
    const body = JSON.stringify({ hook_event_name, session_id: session.header.id });
    queue = queue.then(() => post(address, code, body));
  };
  const isMain = (session) => !['subagent', 'side'].includes(session.header.origin);
  const waits = new Set();

  ctx.on('session/event', (session, event) => {
    if (!isMain(session)) {
      return;
    }
    if (event.type === 'turn/start') {
      waits.clear();
      notify('UserPromptSubmit', session);
    } else if (event.type === 'turn/end') {
      waits.clear();
      notify(ending(event.data.reason.kind), session);
    }
  });
  ctx.on('agent/paused', ({ agent, id }) => {
    if (isMain(agent.session)) {
      waits.add(id);
      notify('PermissionRequest', agent.session);
    }
  });
  ctx.on('agent/resumed', ({ agent, id }) => {
    if (waits.delete(id) && waits.size === 0) {
      notify('PostToolUse', agent.session);
    }
  });
}

function ending(reason) {
  if (reason === 'aborted' || reason === 'interrupted') {
    return 'Interrupt';
  }
  return reason === 'error' ? 'StopFailure' : 'Stop';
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
