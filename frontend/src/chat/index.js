import template from './panel.html';
import styles from '../styles/chat.css';
import { button, element, display } from './view';
import { resolveAnswer, isComparison } from './answers';
import { suggestions } from './suggestions';
function dictation(mic, input) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) return;
  mic.hidden = false;
  let recognition;
  mic.onclick = () => {
    if (recognition) return recognition.stop();
    if (!confirm('Start voice input? Your browser may send audio to its speech service.')) return;
    recognition = new Speech();
    recognition.lang = 'en-IN';
    recognition.onresult = (event) =>
      (input.value = event.results[0][0].transcript.slice(0, input.maxLength));
    recognition.onend = () => {
      recognition = null;
      mic.textContent = 'Dictate';
    };
    recognition.onerror = () => (input.placeholder = 'Voice unavailable. Type your question.');
    mic.textContent = 'Stop mic';
    recognition.start();
  };
  return () => recognition?.abort();
}
export function mountChat() {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  // Build-time literals only. Questions and provider output go through text nodes.
  root.innerHTML = '<style>' + styles + '</style>' + template;
  const get = (selector) => root.querySelector(selector),
    widget = document.querySelector('#raj-launcher'),
    launcher = widget.querySelector('summary');
  const input = get('textarea'),
    panel = get('aside'),
    log = get('#log'),
    main = get('main'),
    send = get('#send');
  const endpoint = document.querySelector('meta[name="raj-api"]').content;
  const topics = [];
  let request;
  const stopVoice = dictation(get('#mic'), input);
  const silence = () => {
    window.speechSynthesis?.cancel();
    stopVoice?.();
  };
  function toggle(open) {
    panel.hidden = !open;
    widget.hidden = open;
    widget.open = false;
    launcher.setAttribute('aria-expanded', open);
    if (!open) silence();
    (open ? input : launcher).focus({ preventScroll: true });
  }
  launcher.onclick = (event) => {
    event.preventDefault();
    toggle(true);
  };
  if (widget.open) toggle(true);
  get('#close').onclick = () => toggle(false);
  get('#size').onclick = () => panel.classList.toggle('full');
  host.onkeydown = (event) => {
    if (event.key === 'Escape') toggle(false);
  };
  const notice = endpoint
    ? 'Eligible questions may go to OpenAI. Public info only.'
    : 'Local search · Tab memory only';
  get('#erase').onclick = () => {
    request?.abort();
    silence();
    topics.length = 0;
    get('#state').textContent = 'Portfolio sources';
    get('#privacy').textContent = notice;
    log.replaceChildren();
    get('section').hidden = false;
    input.value = '';
  };
  get('#state').textContent = endpoint ? 'Portfolio sources' : 'Local search · No LLM';
  get('#privacy').textContent = notice;
  input.maxLength = 3000;
  input.placeholder = 'Ask about Raj’s work…';
  for (const question of suggestions) button(get('#suggest'), question, () => ask(question));
  async function ask(text, retry = false) {
    const question = text.trim();
    if (request || !question || question.length > input.maxLength) return;
    if (retry) {
      topics.pop();
      log.lastElementChild?.remove();
    }
    get('#privacy').textContent = notice;
    request = new AbortController();
    const { signal } = request;
    get('section').hidden = true;
    input.value = '';
    input.required = false;
    send.textContent = 'Stop';
    const turn = element(log, 'article');
    element(
      turn,
      'div',
      isComparison(question) ? 'Job description comparison' : question,
      'question',
    );
    const box = element(turn, 'div', 'Searching portfolio…', 'answer');
    main.scrollTop = main.scrollHeight;
    try {
      const result = await resolveAnswer(
        question,
        topics.at(-1) || '',
        endpoint,
        signal,
        (text) => (box.textContent = text),
      );
      signal.throwIfAborted();
      get('#state').textContent = result.metrics
        ? 'OpenAI · Portfolio sources'
        : result.attempted
          ? 'AI unavailable · Local search'
          : 'Local search · No LLM';
      get('#privacy').textContent = result.metrics
        ? 'Answered by OpenAI using profile evidence'
        : result.attempted
          ? 'AI request attempted · Showing local results'
          : 'Answered locally · No AI request';
      log.querySelectorAll('.again').forEach((node) => node.remove());
      display(
        turn,
        box,
        result,
        () => toggle(false),
        () => ask(question, true),
      );
      const employers = [...result.rows, ...(result.anchor ? [result.anchor] : [])].filter((row) =>
        row.tags.startsWith('career'),
      );
      const anchor = employers.length === 1 ? employers[0] : null;
      const project = new Set(
        result.rows
          .filter((row) =>
            ['knowledge-discovery', 'ticket-agent', 'conversational-search'].includes(row.section),
          )
          .map((row) => row.section),
      );
      topics.push(
        isComparison(question)
          ? ''
          : anchor
            ? anchor.title
            : project.size === 1
              ? {
                  'knowledge-discovery': 'RAG',
                  'ticket-agent': 'Ticket agent',
                  'conversational-search': 'Conversational search',
                }[[...project][0]]
              : result.metrics && !employers.length
                ? question
                : '',
      );
      if (topics.length > 10) topics.shift();
    } catch {
      box.textContent = signal.aborted
        ? 'Stopped.'
        : 'Portfolio search unavailable. Please reload or use the site navigation.';
    } finally {
      while (log.childElementCount > 10) log.firstElementChild.remove();
      request = null;
      send.textContent = 'Send';
      input.required = true;
      main.scrollTop = turn.offsetTop - 8;
    }
  }
  get('form').onsubmit = (event) => {
    event.preventDefault();
    if (request) request.abort();
    else ask(input.value);
  };
  input.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      ask(input.value);
    }
  };
}
