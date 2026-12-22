  function skCur(acq, pr) {
    acq = String(acq || ''); pr = String(pr || '');
    if (acq.indexOf('단추 상점') >= 0) return 'btn';
    if (acq.indexOf('발바닥 코인') >= 0) return 'paw';
    if (acq.indexOf('쇼핑몰') >= 0) return /\d,\d{3},\d{3}/.test(pr) ? 'fonz' : (/^\d/.test(pr) ? 'hwan' : '');
    return '';
  }
