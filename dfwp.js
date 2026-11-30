const DFWP = {};

try {
  DFWP.browser = browser;
} catch {
  DFWP.browser = chrome;
}

if (DFWP.browser.storage.sync) {
  DFWP.storage = DFWP.browser.storage.sync;
} else {
  DFWP.storage = DFWP.browser.storage.local;
}

export default DFWP;
export const local = DFWP.browser.storage.local;

export class Rule {
  constructor(value) {
    this.value = value || '';
  }

  static normalizeHostname(value) {
    if (typeof value !== 'string' || !value || value !== value.trim() || /\s/.test(value)) {
      return null;
    }

    try {
      const parsed = new URL(`http://${value}`);
      const hostname = parsed.hostname.toLowerCase();
      if (!hostname || hostname !== value.toLowerCase() || parsed.username || parsed.password || parsed.port || parsed.pathname !== '/' || parsed.search || parsed.hash) {
        return null;
      }

      if (hostname.startsWith('[') && hostname.endsWith(']')) {
        return /^[\[\]0-9a-f:.]+$/.test(hostname) ? hostname : null;
      }

      const normalized = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
      if (normalized.length > 253) return null;
      const labels = normalized.split('.');
      if (labels.some(label => !label || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))) {
        return null;
      }

      return normalized;
    } catch {
      return null;
    }
  }

  validationError() {
    if (!this.value) return 'Hostname cannot be empty.';
    if (/\s/.test(this.value)) return 'Hostname cannot contain whitespace.';
    if (!Rule.normalizeHostname(this.value)) return `Invalid hostname: ${this.value}`;
    return null;
  }

  get pattern() {
    return new RegExp(this.value || '(?=a)b');
  }

  test(string) {
    const ruleHostname = Rule.normalizeHostname(this.value);
    if (!ruleHostname || typeof string !== 'string') return false;

    try {
      const url = new URL(string);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      const pageHostname = Rule.normalizeHostname(url.hostname);
      return pageHostname === ruleHostname;
    } catch {
      return false;
    }
  }
}

export class Rules extends Set {
  static get [Symbol.species]() { return Set; }

  static deserialize(values) {
    const rules = values.map((v) => new Rule(v));
    return new Rules(rules);
  }

  get array() {
    return Array.from(this);
  }

  filter(cb) {
    return this.array.filter(cb);
  }

  find(cb) {
    return this.array.find(cb);
  }

  serialize() {
    return this.array.map(r => r.value).filter(v => v.length);
  }

  validationError() {
    for (const rule of this) {
      const error = rule.validationError();
      if (error) return error;
    }
    return null;
  }

  some(cb) {
    return this.array.some(cb);
  }
}

export class RuleView {
  constructor(rule, rules) {
    this.rule = rule;
    this.rules = rules;
  }

  onclick(event) {
    this.rules.delete(this.rule);
    event.target.parentNode.remove();
  }

  oninput(event) {
    this.rule.value = event.target.value;
  }

  render(container, templateSelector = '#template') {
    const clone = document.importNode(this.template(templateSelector).content, true);
    const input = clone.querySelector('.input');
    input.value = this.rule.value;
    input.addEventListener('input', this.oninput.bind(this));

    const button = clone.querySelector('.delete');
    if (button) {
      button.addEventListener('click', this.onclick.bind(this));
    }

    container.appendChild(clone);
  }

  template(templateSelector) {
    return document.querySelector(templateSelector);
  }
}
