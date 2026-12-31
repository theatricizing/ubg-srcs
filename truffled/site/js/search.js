"use strict";
function search(input, template) {
  try {
    return new URL(input).toString();
  } catch (e) {}
  try {
    var u = new URL("http://" + input);
    if (u.hostname.includes(".")) return u.toString();
  } catch (e) {}
  return template.replace("%s", encodeURIComponent(input));
}
