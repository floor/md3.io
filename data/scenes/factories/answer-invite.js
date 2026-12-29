export const parts = { said: '[data-said]', list: 'm-list', yes: 'm-split-button', others: 'm-button*' };

// Yes answers at once; its menu says how you will be there. The guests are counted again after each answer.
export function answerInvite({ said, list, yes, others }) {
  const [no, maybe] = others, guests = list.getAllItems().at(-1);
  const answer = (text, count) => {
    said.textContent = text;
    guests.supportingText = count;
    list.refresh();
  };
  const going = '4 going, 1 not, 1 has not answered';
  yes.on('click', () => answer('You are going', going));
  yes.on('select', ({ value }) => answer(value === 'video' ? 'You are going, on video' : 'You are going, in the room', going));
  no.on('click', () => answer('You are not going', '3 going, 2 not, 1 has not answered'));
  maybe.on('click', () => answer('You might go', '3 going, 1 not, 1 might, 1 has not answered'));
}
