import { useLayoutEffect, useRef } from 'react';

// Only a live append should enter with motion. Initial history, earlier pages,
// returning from a thread and recycled cells should all appear immediately.
export default function useChatArrival(scope, messages, ready) {
  const previous = useRef(null);
  const tail = messages[messages.length - 1]?.id;
  const last = previous.current;
  useLayoutEffect(() => { previous.current = ready ? { scope, tail } : null; }, [scope, tail, ready]);
  if (!ready || !tail || last?.scope !== scope || tail === last.tail) return null;
  return !last.tail || messages.some(message => message.id === last.tail) ? tail : null;
}
