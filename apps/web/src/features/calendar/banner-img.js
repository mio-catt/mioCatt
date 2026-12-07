  function bnImg(u) { return typeof u === 'string' && /^(data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+|assets\/inline\/[0-9a-f]{20}\.(webp|png|jpg)|https:\/\/[^\s"'<>]+)$/.test(u) ? u : ''; }
