(() => {
  const wall=document.getElementById('password-wall');
  const form=document.getElementById('password-form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const password=document.getElementById('password-entry').value;
    if (window.SITE_SETTINGS.password !== 'CHANGE-ME' && password === window.SITE_SETTINGS.password) {
      document.getElementById('password-entry').value='';
      wall.remove();
      document.getElementById('begin').focus();
    } else document.getElementById('password-error').textContent='That password doesn’t seem right.';
  });
})();
