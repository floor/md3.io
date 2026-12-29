// Yes answers at once; its menu says how you will be there. The guests are counted again after each answer.
export function answerInvite(app, signal) {
  const said = app.querySelector('[data-said]'), guests = app.querySelector('m-list').lastElementChild, yes = app.querySelector('m-split-button');
  const [no, maybe] = yes.parentElement.querySelectorAll('m-button');
  const answer = (text, count) => {
    said.textContent = text;
    guests.setAttribute('supporting-text', count);
  };
  const going = '4 going, 1 not, 1 has not answered';
  yes.addEventListener('click', () => answer('You are going', going), { signal });
  yes.addEventListener('select', (event) => answer(event.detail.value === 'video' ? 'You are going, on video' : 'You are going, in the room', going), { signal });
  no.addEventListener('click', () => answer('You are not going', '3 going, 2 not, 1 has not answered'), { signal });
  maybe.addEventListener('click', () => answer('You might go', '3 going, 1 not, 1 might, 1 has not answered'), { signal });
}
