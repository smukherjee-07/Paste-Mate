import { Rule } from '../dfwp.js';

const cases = [
  ['https://example.com/path', 'example.com', true],
  ['http://example.com', 'example.com', true],
  ['https://EXAMPLE.COM', 'example.com', true],
  ['https://sub.example.com', 'example.com', false],
  ['https://notexample.com', 'example.com', false],
  ['https://example.com.evil.net', 'example.com', false],
  ['https://example.com:8443/path', 'example.com', true],
  ['https://example.org', 'example.com', false],
  ['https://example.com.', 'example.com', true],
  ['https://localhost:8000', 'localhost', true],
  ['chrome://extensions', 'extensions', false],
  ['about:blank', 'blank', false],
  ['file:///C:/temp/page.html', 'page.html', false],
  ['edge://settings', 'settings', false],
  ['chrome://newtab', 'newtab', false]
];

const results = document.getElementById('results');
for (const [url, value, expected] of cases) {
  const actual = new Rule(value).test(url);
  const row = document.createElement('tr');
  for (const text of [url, value, String(expected), String(actual), actual === expected ? 'PASS' : 'FAIL']) {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.appendChild(cell);
  }
  results.appendChild(row);
}

const invalidValues = ['', ' ', 'example .com', 'https://example.com', 'example.com/path', 'example.com:443', 'example.com:80', 'example.com#'];
for (const value of invalidValues) {
  const actual = new Rule(value).validationError();
  const row = document.createElement('tr');
  for (const text of [`Validation: ${value || '(empty)'}`, value, 'reject', actual ? 'reject' : 'accept', actual ? 'PASS' : 'FAIL']) {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.appendChild(cell);
  }
  results.appendChild(row);
}
