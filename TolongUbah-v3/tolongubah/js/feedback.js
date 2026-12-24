Object.assign(EN, {
  'Saran / Masukan': 'Feedback', 'Jenis': 'Type', 'saran': 'suggestion', 'kritik': 'criticism', 'kendala': 'problem report',
  'Pesan (minimal 5 huruf)': 'Message (at least 5 characters)', 'Kontak (opsional)': 'Contact (optional)', 'Kirim': 'Send',
  'Terkirim. Terima kasih.': 'Sent. Thank you.'
});
async function openFeedback() {
  await ready;
  if (!db) return offline();
  const kind = el('select', {}, ...['saran', 'kritik', 'kendala'].map(k => el('option', { value: k, textContent: k })));
  const message = el('textarea', { maxLength: 2000 }), contact = el('input', { type: 'text', maxLength: 120 }), note = el('p', { role: 'status' });
  const send = el('button', { className: 'primary', textContent: 'Kirim' });
  send.onclick = async () => {
    send.disabled = true;
    const { error } = await db.from('feedback').insert({ kind: kind.value, message: message.value.trim(), contact: contact.value.trim() || null });
    note.textContent = error ? error.message : 'Terkirim. Terima kasih.';
    send.disabled = !error;
    if (!error) track('feedback');
  };
  modal('Saran / Masukan', labeled('Jenis', kind), labeled('Pesan (minimal 5 huruf)', message), labeled('Kontak (opsional)', contact), note, send);
}
