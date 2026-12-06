  function bnImg(u) { return typeof u === 'string' && /^(data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+|https:\/\/[^\s"'<>]+)$/.test(u) ? u : ''; }
