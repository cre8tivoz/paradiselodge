export const btn = (n: number, label: string, action: string) =>
  '<button class="option" data-action="' +
  action +
  '"><span class="idx">0' +
  n +
  '</span>' +
  label +
  '<svg><use href="#right"/></svg></button>'
