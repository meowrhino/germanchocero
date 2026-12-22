// Al cerrar una ficha larga desde su nombre, que va pegado arriba, la página vuelve a ese nombre.
document.addEventListener('toggle', ({ target }) => {
  if (!target.open && target.getBoundingClientRect().top < 0) target.scrollIntoView();
}, true);
