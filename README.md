# BetaLab

App de entrenamiento de escalada (plan de 4 días, temporizadores, propuestas de Kilter y libreta) instalable en el móvil.

- **Web:** https://idelaossa.github.io/betalab/
- **Datos:** Firebase (Firestore + inicio de sesión con Google). Cada cuenta guarda lo suyo en `users/{uid}/…`.
- **Quién puede entrar:** los correos de `firestore.rules` (pégalas en Firebase → Firestore → Reglas).
- **Idiomas:** español, inglés y francés (`i18n.js`).

Se genera a partir de la versión de Claude con `build.py`; no edites `index.html` a mano.
No subas nunca a este repositorio una copia de datos (`copia-*.json`).
