// Only presentation properties are copied from the sender's CSS into the reading frame.
const properties = new Set(
  (
    'color background-color font-family font-size font-weight font-style line-height text-align ' +
    'text-decoration text-transform letter-spacing vertical-align white-space width max-width ' +
    'margin margin-left margin-right margin-top margin-bottom padding padding-left padding-right ' +
    'padding-top padding-bottom border border-color border-width border-style border-radius ' +
    'border-top border-right border-bottom border-left border-collapse border-spacing list-style-type'
  ).split(' '),
);

function declarations(style: CSSStyleDeclaration) {
  return Array.from(style)
    .flatMap((name) => {
      const value = style.getPropertyValue(name).trim();
      if (
        !properties.has(name) ||
        value.length > 180 ||
        !/^[\p{L}\d\s.,%#'"()/+-]+$/u.test(value) ||
        /(?:url|image|var|env|attr|expression)\s*\(/i.test(value)
      )
        return [];
      if (name === 'white-space' && !['normal', 'pre-wrap', 'pre-line'].includes(value)) return [];
      return [name + ':' + value];
    })
    .join(';');
}

import DOMPurify from 'dompurify';

export function mailDocument(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const rules: string[] = [];
  // Email templates commonly use short, class-based stylesheets in the document head.
  for (const node of template.content.querySelectorAll('style')) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync((node.textContent || '').slice(0, 100000));
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const selector = rule.selectorText;
      if (selector.length > 180 || !/^[\w.# ,>+-]+$/.test(selector)) continue;
      const css = declarations(rule.style);
      if (css) rules.push(selector + '{' + css + '}');
    }
    node.remove();
  }
  const fragment = DOMPurify.sanitize(template.content, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS:
      'p br strong b em i u s small sub sup h1 h2 h3 h4 h5 h6 ul ol li blockquote pre code table caption colgroup col thead tbody tfoot tr td th hr span div header footer section article center font a img'.split(
        ' ',
      ),
    ALLOWED_ATTR:
      'class style align valign bgcolor color width colspan rowspan cellpadding cellspacing border role alt src href'.split(
        ' ',
      ),
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  for (const el of fragment.querySelectorAll<HTMLElement>('*')) {
    if (el.hasAttribute('style')) {
      const css = declarations(el.style);
      el.removeAttribute('style');
      if (css) {
        const id = 's' + rules.length;
        el.setAttribute('data-format', id);
        rules.push('[data-format="' + id + '"]{' + css + '}');
      }
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      } else el.removeAttribute('href');
    }
    if (
      el.tagName === 'IMG' &&
      !/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z\d+/=\s]+$/i.test(
        el.getAttribute('src') || '',
      )
    ) {
      el.replaceWith(document.createTextNode(el.getAttribute('alt') || ''));
    }
  }
  const content = document.createElement('template');
  content.content.append(fragment);
  const nonce = crypto.randomUUID();
  return {
    visible: !!content.content.textContent?.trim() || !!content.content.querySelector('img'),
    source: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'"><style nonce="${nonce}">
*{box-sizing:border-box}html,body{margin:0;min-width:0}body{display:flow-root;padding:4px 0;font:14px/1.6 system-ui,sans-serif;color:#18181b;overflow-wrap:anywhere}
body>:first-child{margin-top:0}body>:last-child{margin-bottom:0}blockquote{margin-inline:0;padding-inline-start:1em;border-inline-start:3px solid #ddd;color:#54545a}
pre{white-space:pre-wrap}table{border-spacing:0}img{vertical-align:middle;height:auto}a[href]{color:#006edb}
${rules.join('\n')}
table,img,div{max-width:100%!important}pre,td,th{overflow-wrap:anywhere}@media(max-width:600px){table{table-layout:fixed}td,th{white-space:normal!important}}
</style></head><body>${content.innerHTML}</body></html>`,
  };
}
