(() => {
  const topic = new URLSearchParams(location.search).get("topic");
  const select = document.querySelector('#contact-form select[name="topic"]');
  if (select && topic && Array.from(select.options).some(option => option.value === topic)) select.value = topic;
})();
