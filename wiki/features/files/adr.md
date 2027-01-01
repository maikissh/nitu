---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2027-01-01** · La papelera de Windows usa `IFileOperation` y corta el borrado de lo que no vaya a ir a la papelera.
  *Por qué:* Nitu no borra del todo, y sin cortarlo Windows elimina para siempre y sin preguntar lo que no cabe.
- **2026-12-26** · Al mover o renombrar, las pestañas y los textos sin guardar pasan a la ruta nueva. Mover no
  pregunta ni pisa, y se puede deshacer.
  *Por qué:* cerrar pestañas o bloquear por no haber guardado corta el trabajo.
- **2026-12-26** · Crear, renombrar y eliminar van sin ventanas: el nombre se escribe en el árbol y eliminar no pregunta.
  *Por qué:* lo eliminado se recupera de la papelera.
- **2026-12-24** · El árbol enseña todo menos `.git`; lo ignorado va en gris y con una I.
  *Por qué:* hay que poder abrir archivos como `.env`.
- **2026-12-24** · El árbol crea, duplica, mueve, renombra y elimina. Eliminar es mandar a la papelera.
  *Por qué:* un borrado desde la interfaz tiene que poder deshacerse.
