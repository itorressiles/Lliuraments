# Lliuraments

Petita aplicació web per fer el seguiment, per alumne, de si ha lliurat cada
pràctica d'una assignatura i en quina data. Mostra una graella amb els alumnes
(filera) enfront de les pràctiques (columna); cada cel·la indica l'estat del
lliurament d'aquell alumne en aquella pràctica: **Pendent**, **Lliurat** (lliurat
en data o abans de la data límit) o **Tard** (lliurat després de la data límit).

## Què s'hi pot fer

- Consultar la graella de lliuraments (alumnes × pràctiques) amb l'estat i la
  data de cada cel·la.
- Marcar una entrega: en una cel·la pendent s'obre un editor en línia amb un
  camp de data i els botons **Desa** / **Cancel·la**.
- Desmarcar o editar una entrega ja marcada: una cel·la marcada queda blocada i
  ofereix **Desmarca** (desfés, amb confirmació) o bé **Desa** (canvia la data) i
  **Esborra** (elimina l'entrega).
- Gestionar alumnes: afegir, editar i eliminar alumnes (nom i grup). En eliminar
  un alumne també se n'eliminen les seves entregues.
- Gestionar pràctiques: afegir, editar i eliminar pràctiques (títol i data
  límit). En eliminar una pràctica també se n'eliminen les entregues associades.
- Veure recomptes per alumne (lliurats / tardor / pendents) i un resum per
  pràctica (percentatge d'entregues i dies restants fins a la data límit).

Totes les dades es llegeixen i s'escriuen a través de l'API; no hi ha dades
escrites a mà al codi de la pàgina.

## Requisits

- **Node.js** (versions recents, amb suport per a mòduls ES i `node --test`).

El projecte **no té dependències npm** ni pas de compilació: el servidor només
fa servir mòduls integrats de Node (`node:http`, `node:fs` i `node:path`).

## Com engegar l'aplicació

```
npm start
```

Això arrenca el servidor a `http://localhost:3000`; obre aquesta adreça al
navegador. Pots canviar el port amb la variable d'entorn `PORT`
(per exemple, `PORT=8080 npm start`).

## Com executar les proves

```
npm test
```

Executa `node --test` sobre tots els fitxers de `tests/` (proves unitàries de
`webs/lliuraments.js` i proves d'integració de l'API). Les proves d'API arrenquen
el servidor en un port efímer amb una còpia temporal de les dades, de manera que
**mai no modifiquen** `data/lliuraments.json`.

## Estructura de carpetes

```
/
  server.js                 # servidor Node (només node:http, node:fs, node:path)
  package.json              # "type":"module", scripts: start, test
  opencode.json             # configuració de l'arnès d'agents
  data/
    lliuraments.json        # fitxer únic de dades
  webs/
    index.html              # pàgina única
    styles.css              # tots els estils
    main.js                 # enganxat al DOM del navegador (fetch, render, events)
    lliuraments.js          # lògica de domini pura (mòdul ES, usat pel servidor, la pàgina i les proves)
  tests/
    lliuraments.test.mjs    # proves unitàries de webs/lliuraments.js
    api.test.mjs            # proves d'integració de l'API
  tasks/                    # un fitxer Markdown per tasca, amb els seus criteris d'acceptació
  PLAN.md                   # llista de tasques (ordre i estat)
  AGENTS.md                 # documentació de l'arnès d'agents
```

## On es desen les dades

Totes les dades viuen en un únic fitxer JSON, `data/lliuraments.json`. El
servidor el llegeix des del disc a cada petició i hi escriu a cada modificació;
no en fa cap caché en memòria. El fitxer conté tres arrais:

- `practices`: cada pràctica té `id`, `title` i `dueDate` (`YYYY-MM-DD`).
- `students`: cada alumne té `id`, `name` i `group`.
- `deliveries`: cada entrega té `studentId`, `practiceId` i `date` (`YYYY-MM-DD`).

Exemple (extracte):

```json
{
  "practices": [
    { "id": 1, "title": "Project 1: Version control basics", "dueDate": "2026-10-15" }
  ],
  "students": [
    { "id": 1, "name": "Ada Lovelace", "group": "2A" }
  ],
  "deliveries": [
    { "studentId": 1, "practiceId": 1, "date": "2026-10-12" }
  ]
}
```

Les dades que hi ha ara a `data/lliuraments.json` són de mostra; pots esborrar-
les o editar-les directament al fitxer i la pàgina les llegirà en la següent
càrrega.

## Rutes de l'API

Totes les rutes de dades responen amb JSON. Les operacions d'escriptura
responen `200` amb l'objecte de dades complet i actualitzat; una entrada no
vàlida respon `400` i una ruta o identificador desconegut respon `404` (amb un
cos `{ "error": "…" }`).

| Mètode | Ruta | Descripció |
|--------|------|------------|
| `GET` | `/api/data` | Llegeix tot l'objecte de dades (només lectura). |
| `POST` | `/api/students` | Afegeix un alumne (`{ name, group }`). |
| `PUT` | `/api/students/{id}` | Actualitza un alumne. |
| `DELETE` | `/api/students/{id}` | Elimina un alumne i les seves entregues. |
| `POST` | `/api/practices` | Afegeix una pràctica (`{ title, dueDate }`). |
| `PUT` | `/api/practices/{id}` | Actualitza una pràctica. |
| `DELETE` | `/api/practices/{id}` | Elimina una pràctica i les seves entregues. |
| `PUT` | `/api/deliveries` | Marca o canvia una entrega (`{ studentId, practiceId, date }`). |
| `DELETE` | `/api/deliveries/{studentId}/{practiceId}` | Desmarca (elimina) una entrega. |

## Avís d'ús

Lliuraments és una eina **per a un sol usuari, sense inici de sessió ni
gestió d'usuaris**. Està pensada per executar-se a l'ordinador del docent, en un
entorn de confiança, i **no per publicar-la a Internet** amb dades reals
d'alumnes: no hi ha autenticació, autorització ni xifrat, i qualsevol persona
amb accés al servidor podria llegir i modificar les dades. Fes-la servir en
local i no hi posis dades personals reals si l'exposes a una xarxa.

## Nota sobre el desenvolupament

Aquest projecte es desenvolupa amb **agents** (orquestador, programador i
revisor) que implementen i validen les tasques una per una. Les regles
d'aquest flux de treball i de disseny són a [`AGENTS.md`](AGENTS.md); la llista
de tasques i el seu estat són a [`PLAN.md`](PLAN.md).
