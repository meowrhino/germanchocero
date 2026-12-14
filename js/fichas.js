// Las flechas ◀ ▶ de los poemas: pasan una ficha. Sin JS la fila se pasa igual, de lado.
for (const file of document.querySelectorAll('.file')) {
  const row = file.querySelector('.row');
  const arrows = file.querySelector('.arrows');
  arrows.hidden = false;
  arrows.addEventListener('click', (e) => {
    const dir = Number(e.target.closest('button')?.dataset.dir);
    if (dir) row.scrollBy({ left: dir * row.firstElementChild.offsetWidth, behavior: 'smooth' });
  });
}
