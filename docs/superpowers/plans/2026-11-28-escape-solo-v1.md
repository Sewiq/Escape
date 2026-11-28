# Escape solo v1 — plan budowy

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grywalny na telefonie escape room 3D „Dom zegarmistrza": 3 pokoje, 7 zagadek, tryb solo, instalowalny jako PWA.

**Architecture:** Trzy warstwy. Silnik (`src/engine`) to czysta funkcja `reduce(level, state, action)` bez zależności od wyświetlania. Scena (`src/scene`, Three.js) buduje pokoje z danych poziomu i animuje zdarzenia silnika. Interfejs (`src/ui`) to HTML/CSS nad sceną. `src/app` spina je, trzyma zapis, czas i dźwięk.

**Tech Stack:** TypeScript (strict), Vite, Three.js, Vitest, Playwright, vite-plugin-pwa. Bez innych zależności uruchomieniowych.

**Spec:** `docs/superpowers/specs/2026-11-28-escape-design.md`

## Global Constraints

- Silnik nie importuje niczego z `three`, `src/scene`, `src/ui` ani DOM.
- Każdy element interaktywny ma pole dotyku co najmniej 44×44 px.
- Orientacja pionowa; w poziomie ekran „obróć telefon".
- iPhone (Safari) i Android (Chrome), dwie ostatnie główne wersje systemu.
- Co najmniej 30 kl./s na telefonie średniej klasy: pixel ratio ≤ 2, bez cieni liczonych na żywo, renderowanie tylko przy zmianie lub animacji.
- Bez zewnętrznych plików modeli i dźwięków: bryły i efekty powstają w kodzie.
- Wszystkie teksty widoczne dla gracza w `src/i18n/pl.ts`; w kodzie tylko klucze.
- Zła próba nie karze i nie zużywa przedmiotu. Poziomu nie da się zablokować.
- Zapis w `localStorage` z numerem wersji; niezgodny zapis jest odrzucany.
- `base: './'` w Vite, żeby gra działała pod dowolną ścieżką hostingu.
- Nazwy, postacie, poziomy i styl graficzny są własne.
- Telefon odniesienia: Samsung Galaxy A53 (Android, Chrome).
- Publikacja wyłącznie na GitHub Pages tego repozytorium (zgoda właściciela z 2026-11-28).

## Review Focus

1. `localStorage` niedostępny lub zapis uszkodzony (tryb prywatny, ręczna edycja): gra startuje od nowa i działa bez zapisu. → Task 6.
2. Szybkie, powtórzone stuknięcia w ten sam element (także w trakcie animacji): przedmiot trafia do ekwipunku raz, zagadka rozwiązuje się raz. → Task 1, 2.
3. Użycie niewłaściwego przedmiotu lub przedmiotu na już otwartym elemencie: przedmiot zostaje w ekwipunku. → Task 2.
4. Aplikacja w tle lub zablokowany ekran: czas nie rośnie, po powrocie gra jest w tym samym stanie. → Task 6.
5. Brak WebGL lub utrata kontekstu graficznego: czytelny komunikat zamiast czarnego ekranu, po odzyskaniu kontekstu scena wraca. → Task 7.

## Struktura plików

```
index.html
vite.config.ts  tsconfig.json  playwright.config.ts
src/
  main.ts                    start aplikacji
  engine/
    types.ts                 typy poziomu, stanu, akcji, zdarzeń
    reduce.ts                initialState, reduce
    hints.ts                 activeHintNode
    validate.ts              validateLevel, playSolution
  levels/
    watchmaker.ts            dane „Domu zegarmistrza"
    index.ts                 LEVELS
  i18n/
    pl.ts  index.ts          słownik i t()
  app/
    game.ts                  createGame: stan + zapis + czas
    save.ts                  odczyt/zapis z wersją
    navigation.ts            stos widoków kamery (czysta logika)
    audio.ts                 efekty Web Audio
  scene/
    renderer.ts              Three: płótno, rozmiar, render na żądanie
    cameraRig.ts             punkty widzenia, płynne przejścia, rozglądanie
    picking.ts               dotyk → węzeł, pola dotyku ≥ 44 px
    roomBuilder.ts           pokój + węzły z danych
    sceneController.ts       zdarzenia silnika → animacje
    palette.ts               kolory i materiały
    prefabs/                 jeden plik na klocek + index.ts (rejestr)
  ui/
    hud.ts inventory.ts codePad.ts dialPad.ts hintPanel.ts
    menu.ts endScreen.ts rotateNotice.ts ui.css
tests/
  engine/*.test.ts  levels/*.test.ts  app/*.test.ts
  e2e/playthrough.spec.ts
```

## Typy wspólne (definiuje Task 1, używają wszystkie)

```ts
// src/engine/types.ts
export type Id = string;
export type TextKey = string;

export type Effect = { type: 'giveItem'; item: Id };

export type Mechanism =
  | { kind: 'clue' }                                            // tylko do obejrzenia
  | { kind: 'take'; item: Id }                                  // stuknięcie daje przedmiot, raz
  | { kind: 'useItem'; item: Id; consume: boolean; effects: Effect[] }
  | { kind: 'code'; code: string; effects: Effect[] }           // code: same cyfry
  | { kind: 'sequence'; parts: Id[]; order: Id[]; effects: Effect[] }
  | { kind: 'dial'; target: number; step: number; effects: Effect[] } // minuty 0..719
  | { kind: 'door'; to: Id | 'EXIT'; key?: Id };

export interface ViewDef { distance: number; height: number; yaw?: number }

export interface NodeDef {
  id: Id;
  room: Id;
  prefab: string;                      // nazwa klocka sceny
  params?: Record<string, unknown>;    // parametry klocka
  position: [number, number, number];  // metry, układ pokoju
  rotationY?: number;                  // radiany
  parent?: Id;                         // węzeł, w którego zbliżeniu ten jest dostępny
  view?: ViewDef;                      // zbliżenie po stuknięciu
  enabledWhen?: Id[];                  // wszystkie te węzły muszą być rozwiązane
  mechanism: Mechanism;
}

export interface RoomDef { id: Id; name: TextKey; size: [number, number, number]; view: ViewDef }
export interface ItemDef { id: Id; name: TextKey; icon: string }  // icon: nazwa klocka-ikony
export interface HintDef { node: Id; texts: [TextKey, TextKey, TextKey] }

export interface LevelDef {
  id: Id; title: TextKey; startRoom: Id;
  rooms: RoomDef[]; items: ItemDef[]; nodes: NodeDef[];
  hints: HintDef[];        // w kolejności rozwiązywania
  solution: Action[];      // przejście wzorcowe
}

export type Action =
  | { type: 'tap'; node: Id }
  | { type: 'select'; item: Id | null }
  | { type: 'enterCode'; node: Id; code: string }
  | { type: 'press'; node: Id; part: Id }
  | { type: 'setDial'; node: Id; minutes: number }
  | { type: 'hint' };

export type RejectReason = 'disabled' | 'needsItem' | 'wrongItem' | 'wrong' | 'locked';

export type GameEvent =
  | { type: 'taken'; node: Id; item: Id }
  | { type: 'given'; node: Id; item: Id }
  | { type: 'itemUsed'; node: Id; item: Id; consumed: boolean }
  | { type: 'solved'; node: Id }
  | { type: 'rejected'; node: Id; reason: RejectReason }
  | { type: 'sequenceProgress'; node: Id; count: number }
  | { type: 'sequenceReset'; node: Id }
  | { type: 'selected'; item: Id | null }
  | { type: 'moved'; room: Id }
  | { type: 'hint'; node: Id; level: 1 | 2 | 3; text: TextKey }
  | { type: 'escaped' };

export interface GameState {
  levelId: Id; room: Id;
  inventory: Id[]; selected: Id | null;
  solved: Id[];                          // rozwiązane/zabrane/odblokowane węzły
  sequence: Record<Id, Id[]>;            // postęp sekwencji
  hintLevel: Record<Id, number>;         // 0..3 na węzeł
  hintsUsed: number;
  escaped: boolean;
}

export interface Result { state: GameState; events: GameEvent[] }
```

Reguły wspólne dla `reduce`:
- Czysta funkcja; nie mutuje wejścia. Po `escaped: true` każda akcja zwraca stan bez zmian i `[]`.
- Akcja na nieznany węzeł, węzeł z innego pokoju niż `state.room` lub akcja niepasująca do mechanizmu: stan bez zmian, `[]`.
- Węzeł z niespełnionym `enabledWhen`: `rejected/disabled`.
- Akcja na już rozwiązany węzeł (poza `door`): stan bez zmian, `[]`.
- Rozwiązanie węzła: dopisanie do `solved`, zdarzenie `solved`, potem `given` dla każdego efektu.

---

### Task 1: Szkielet projektu i silnik — podnoszenie i zaznaczanie

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.ts`
- Create: `src/engine/types.ts`, `src/engine/reduce.ts`
- Test: `tests/engine/take.test.ts`, `tests/engine/fixtures.ts`

**Interfaces:**
- Produces: wszystkie typy z sekcji „Typy wspólne"; `initialState(level: LevelDef): GameState`; `reduce(level: LevelDef, state: GameState, action: Action): Result`.
- Produces: `tests/engine/fixtures.ts` eksportuje `tinyLevel: LevelDef` — dwa pokoje `a`, `b`; w `a` węzeł `coat` (`take` → `key`), `box` (`useItem` `key`, consume, daje `gem`), `door-ab` (`door` do `b`, `enabledWhen: ['box']`); w `b` węzeł `exit` (`door` do `'EXIT'`, `key: 'gem'`).

- [ ] **Step 1: Szkielet.** `npm create`-u nie używać; napisać pliki ręcznie. Skrypty: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `e2e` (`playwright test`). `vite.config.ts`: `base: './'`. `tsconfig`: `strict`, `noUncheckedIndexedAccess`. `src/main.ts` na razie wypisuje tytuł do `#app`. Zależności: `three`, dev: `typescript`, `vite`, `vitest`, `@types/three`. Playwright jest zainstalowany globalnie — nie dodawać do `package.json` innej wersji niż zainstalowana (`npx playwright --version`).
- [ ] **Step 2: Sprawdzenie.** `npm run build` kończy się bez błędów.
- [ ] **Step 3: Testy (mają nie przejść).** `tests/engine/take.test.ts`:

```ts
test('initialState starts in startRoom with empty inventory', () => {
  const s = initialState(tinyLevel);
  expect(s).toMatchObject({ room: 'a', inventory: [], selected: null, solved: [], escaped: false, hintsUsed: 0 });
});
test('tap on take node gives the item once', () => {
  const r1 = reduce(tinyLevel, initialState(tinyLevel), { type: 'tap', node: 'coat' });
  expect(r1.state.inventory).toEqual(['key']);
  expect(r1.events).toEqual([{ type: 'taken', node: 'coat', item: 'key' }]);
  const r2 = reduce(tinyLevel, r1.state, { type: 'tap', node: 'coat' });
  expect(r2.state).toEqual(r1.state);
  expect(r2.events).toEqual([]);
});
test('select toggles only items in inventory', () => {
  const s0 = initialState(tinyLevel);
  expect(reduce(tinyLevel, s0, { type: 'select', item: 'key' }).state.selected).toBeNull();
  const s1 = reduce(tinyLevel, s0, { type: 'tap', node: 'coat' }).state;
  const r = reduce(tinyLevel, s1, { type: 'select', item: 'key' });
  expect(r.state.selected).toBe('key');
  expect(r.events).toEqual([{ type: 'selected', item: 'key' }]);
});
test('reduce does not mutate its input', () => {
  const s0 = Object.freeze(initialState(tinyLevel));
  expect(() => reduce(tinyLevel, s0, { type: 'tap', node: 'coat' })).not.toThrow();
});
test('unknown node or node in another room is ignored', () => {
  const s0 = initialState(tinyLevel);
  expect(reduce(tinyLevel, s0, { type: 'tap', node: 'nope' })).toEqual({ state: s0, events: [] });
  expect(reduce(tinyLevel, s0, { type: 'tap', node: 'exit' })).toEqual({ state: s0, events: [] });
});
```

- [ ] **Step 4:** `npm test` — FAIL (brak `reduce`).
- [ ] **Step 5:** Zaimplementować `types.ts` (dokładnie jak w „Typy wspólne"), `initialState`, oraz w `reduce` obsługę `select` i `tap` dla `take`. Pozostałe mechanizmy zwracają na razie stan bez zmian.
- [ ] **Step 6:** `npm test` — PASS.
- [ ] **Step 7:** Commit `feat: project skeleton and engine take/select`.

### Task 2: Silnik — użycie przedmiotu, drzwi, warunki

**Files:**
- Modify: `src/engine/reduce.ts`
- Test: `tests/engine/items-doors.test.ts`

**Interfaces:**
- Consumes: `reduce`, `initialState`, `tinyLevel`.
- Produces: zachowanie `tap` dla `useItem` i `door` (niżej).

Zachowanie:
- `useItem`: bez zaznaczenia → `rejected/needsItem`; inny przedmiot → `rejected/wrongItem`, przedmiot zostaje; właściwy → `itemUsed`, `solved`, `given…`; przy `consume` przedmiot znika z ekwipunku; `selected` wraca na `null`.
- `door` z `key`, nieodblokowane: jak `useItem` z `consume: true`, ale brak zaznaczenia daje `rejected/locked`. Odblokowanie dopisuje drzwi do `solved`.
- `door` odblokowane (lub bez `key`) i z spełnionym `enabledWhen`: `to` = pokój → `room` zmienia się, zdarzenie `moved`; `to` = `'EXIT'` → `escaped: true`, zdarzenie `escaped`.
- Odblokowanie drzwi `'EXIT'` kluczem od razu kończy grę: zdarzenia `itemUsed`, `solved`, `escaped`.

- [ ] **Step 1: Testy.**

```ts
const playOn = (level: LevelDef, actions: Action[]) => actions.reduce((s, a) => reduce(level, s, a).state, initialState(level));
const play = (actions: Action[]) => playOn(tinyLevel, actions);

test('useItem without selection is rejected with needsItem', () => {
  const r = reduce(tinyLevel, play([{ type: 'tap', node: 'coat' }]), { type: 'tap', node: 'box' });
  expect(r.events).toEqual([{ type: 'rejected', node: 'box', reason: 'needsItem' }]);
});
test('correct item solves, consumes, gives effects and clears selection', () => {
  const s = play([{ type: 'tap', node: 'coat' }, { type: 'select', item: 'key' }]);
  const r = reduce(tinyLevel, s, { type: 'tap', node: 'box' });
  expect(r.state.inventory).toEqual(['gem']);
  expect(r.state.selected).toBeNull();
  expect(r.state.solved).toContain('box');
  expect(r.events).toEqual([
    { type: 'itemUsed', node: 'box', item: 'key', consumed: true },
    { type: 'solved', node: 'box' },
    { type: 'given', node: 'box', item: 'gem' },
  ]);
});
test('door with unmet enabledWhen is rejected as disabled', () => {
  const r = reduce(tinyLevel, initialState(tinyLevel), { type: 'tap', node: 'door-ab' });
  expect(r.events).toEqual([{ type: 'rejected', node: 'door-ab', reason: 'disabled' }]);
  expect(r.state.room).toBe('a');
});
test('wrong item on a keyed door is rejected and kept', () => {
  // używa osobnego poziomu `tinyLevelWithPebble` z fixtures: tinyLevel + przedmiot 'pebble' podnoszony w pokoju b (węzeł 'floor')
  const s = playOn(tinyLevelWithPebble, [{ type: 'tap', node: 'coat' }, { type: 'select', item: 'key' }, { type: 'tap', node: 'box' },
                  { type: 'tap', node: 'door-ab' }, { type: 'tap', node: 'floor' }, { type: 'select', item: 'pebble' }]);
  const r = reduce(tinyLevelWithPebble, s, { type: 'tap', node: 'exit' });
  expect(r.events).toEqual([{ type: 'rejected', node: 'exit', reason: 'wrongItem' }]);
  expect(r.state.inventory).toEqual(['gem', 'pebble']);
});
test('full tiny level escapes and then ignores further actions', () => {
  const s = play([{ type: 'tap', node: 'coat' }, { type: 'select', item: 'key' }, { type: 'tap', node: 'box' },
                  { type: 'tap', node: 'door-ab' }, { type: 'select', item: 'gem' }, { type: 'tap', node: 'exit' }]);
  expect(s.escaped).toBe(true);
  expect(reduce(tinyLevel, s, { type: 'tap', node: 'exit' })).toEqual({ state: s, events: [] });
});
test('tapping a solved useItem node again changes nothing', () => {
  const s = play([{ type: 'tap', node: 'coat' }, { type: 'select', item: 'key' }, { type: 'tap', node: 'box' }]);
  expect(reduce(tinyLevel, s, { type: 'tap', node: 'box' })).toEqual({ state: s, events: [] });
});
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Dodać `tinyLevelWithPebble` do fixtures (`tinyLevel` zostaje bez zmian, bo Task 4 wymaga, by był poprawny); zaimplementować zachowanie opisane wyżej.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: engine items, doors and conditions`.

### Task 3: Silnik — kod, sekwencja, tarcza

**Files:**
- Modify: `src/engine/reduce.ts`
- Test: `tests/engine/mechanisms.test.ts` (własny mały poziom w pliku testu: jeden pokój, węzły `lock` kod `'352'`, `books` części `['r','g','b','y']` kolejność `['b','r','y','g']`, `clock` cel `275` krok `5`)

**Interfaces:**
- Produces: obsługa akcji `enterCode`, `press`, `setDial`.

Zachowanie:
- `enterCode`: równy `code` → `solved` + efekty; inny → `rejected/wrong`.
- `press`: część spoza `parts` → ignorowana. Część zgodna z następną w `order` → dopisanie do `state.sequence[node]`, `sequenceProgress` z `count`; po ostatniej → `solved` + efekty, wpis w `sequence` usunięty. Część niezgodna → `sequence[node] = []`, zdarzenie `sequenceReset` (bez `rejected`).
- `setDial`: `minutes` normalizowane modulo 720; równe `target` → `solved` + efekty; inne → `rejected/wrong`. Wartość niebędąca wielokrotnością `step` → `rejected/wrong`.

- [ ] **Step 1: Testy.** Po jednym teście na każde zdanie powyżej; w szczególności:

```ts
test('code 352 solves, 353 is rejected as wrong', …);
test('sequence b,r,y,g solves and emits progress 1,2,3 then solved', …);
test('wrong press resets progress to zero and emits sequenceReset', …);   // b, r, g → reset; potem b,r,y,g rozwiązuje
test('setDial 275 solves; 995 (=275 mod 720) solves; 270 is rejected; 277 is rejected', …);
test('mechanism action on a node of another kind is ignored', …);          // enterCode na 'books' → stan bez zmian, []
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementacja.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: engine code, sequence and dial mechanisms`.

### Task 4: Podpowiedzi i walidacja poziomu

**Files:**
- Create: `src/engine/hints.ts`, `src/engine/validate.ts`
- Modify: `src/engine/reduce.ts` (akcja `hint`)
- Test: `tests/engine/hints.test.ts`, `tests/engine/validate.test.ts`

**Interfaces:**
- Produces: `activeHintNode(level: LevelDef, state: GameState): Id | null` — pierwszy wpis z `level.hints`, którego węzeł nie jest w `solved`.
- Produces: `playSolution(level: LevelDef): { state: GameState; rejected: GameEvent[] }` — odtwarza `level.solution` od `initialState`, zbiera wszystkie zdarzenia `rejected`.
- Produces: `validateLevel(level: LevelDef): string[]` — lista błędów, pusta gdy poziom poprawny.

Zachowanie `hint`: dla `activeHintNode` podnosi `hintLevel[node]` o 1 (maks. 3), przy każdym podniesieniu `hintsUsed += 1` i zdarzenie `hint` z tekstem danego stopnia. Przy poziomie 3 ponowne `hint` zwraca to samo zdarzenie stopnia 3 bez zwiększania `hintsUsed`. Gdy brak aktywnego węzła: `[]`.

`validateLevel` zgłasza błąd, gdy: identyfikatory węzłów/przedmiotów/pokoi się powtarzają; węzeł wskazuje nieistniejący pokój, `parent`, `enabledWhen`, przedmiot lub pokój docelowy; `sequence.order` nie jest permutacją `parts`; `code` nie składa się z samych cyfr; `dial.target` nie jest wielokrotnością `step` w zakresie 0..719; przedmiot nie jest przez nic dawany albo przez nic używany; węzeł z mechanizmem innym niż `clue`/`door` bez klucza nie ma wpisu w `hints`; `playSolution` nie kończy się `escaped` albo zawiera `rejected`; jakiś węzeł niebędący `clue` nie jest po przejściu wzorcowym w `solved` (drzwi bez klucza: wyjątek).

- [ ] **Step 1: Testy.** `hints.test.ts`: trzy stopnie po kolei, `hintsUsed` = 3 po czterech wywołaniach, przejście na kolejny węzeł po rozwiązaniu, `[]` gdy wszystko rozwiązane. `validate.test.ts`: `validateLevel(tinyLevel)` → `[]`; po jednym teście na każdą klasę błędu wyżej, każdy na kopii `tinyLevel` z jedną usterką, asercja `expect(errors.length).toBeGreaterThan(0)` i `expect(errors.join()).toMatch(/<id usterki>/)`.
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementacja. Dodać do fixtures `hints` i `solution` dla `tinyLevel`.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: hints and level validation`.

### Task 5: Dane „Domu zegarmistrza" i słownik

**Files:**
- Create: `src/levels/watchmaker.ts`, `src/levels/index.ts`, `src/i18n/pl.ts`, `src/i18n/index.ts`
- Test: `tests/levels/watchmaker.test.ts`, `tests/i18n.test.ts`

**Interfaces:**
- Produces: `watchmaker: LevelDef`; `LEVELS: LevelDef[]`; `t(key: TextKey, vars?: Record<string, string | number>): string` (brak klucza → zwraca klucz i `console.warn`); `pl: Record<TextKey, string>`.

Wartości wiążące (ze specyfikacji i ustalone tutaj):

| Pokój | id | rozmiar (m) |
|---|---|---|
| Przedpokój | `hall` | 4 × 2.8 × 4 |
| Gabinet | `study` | 4.5 × 2.8 × 4 |
| Warsztat | `workshop` | 4 × 2.8 × 3.5 |

Przedmioty: `small-key`, `clock-hand`, `gear`, `workshop-key`, `brass-key`.

| Węzeł | pokój | prefab | mechanizm |
|---|---|---|---|
| `coat` | hall | `coatRack` | `take` → `small-key` |
| `dresser` | hall | `dresser` | `useItem small-key` consume → `clock-hand` |
| `picture-1/2/3` | hall | `picture` | `clue`; `params.birds` = 3, 5, 2; `params.symbol` = `moon`, `sun`, `star` |
| `grandfather-clock` | hall | `grandfatherClock` | `clue`; `params.minutes` = 275 (4:35) |
| `study-lock` | hall | `codeLock` | `code '352'`; `params.symbols` = `['moon','sun','star']`; na ścianie obok drzwi, bez `parent` i bez `view` |
| `door-study` | hall | `door` | `door` → `study`, `enabledWhen: ['study-lock']` |
| `door-exit` | hall | `door` | `door` → `'EXIT'`, `key: 'brass-key'` |
| `door-hall-s` | study | `door` | `door` → `hall` |
| `rug` | study | `rug` | `clue`; `params.stripes` = `['blue','red','yellow','green']` |
| `bookshelf` | study | `bookshelf` | `sequence` parts `['red','green','blue','yellow']`, order `['blue','red','yellow','green']` → `gear` |
| `wall-clock-mount` | study | `wallClock` | `useItem clock-hand` consume, bez efektów |
| `wall-clock-dial` | study | (ten sam obiekt; `parent: 'wall-clock-mount'`, prefab `none`) | `dial` target 275 step 5, `enabledWhen: ['wall-clock-mount']` → `workshop-key` |
| `blueprint` | study | `blueprint` | `clue`; `params.order` = `['c','a','b']` |
| `door-workshop` | study | `door` | `door` → `workshop`, `key: 'workshop-key'` |
| `door-study-w` | workshop | `door` | `door` → `study` |
| `machine-gear` | workshop | `machine` | `useItem gear` consume, bez efektów |
| `machine-levers` | workshop | (`parent: 'machine-gear'`, prefab `none`) | `sequence` parts `['a','b','c']`, order `['c','a','b']`, `enabledWhen: ['machine-gear']` → `brass-key` |

Pozycje, obroty i `view` dobiera implementer tak, by meble stały przy ścianach i nie nachodziły na siebie. `hints` w kolejności: `coat`, `dresser`, `study-lock`, `bookshelf`, `wall-clock-mount`, `wall-clock-dial`, `door-workshop`, `machine-gear`, `machine-levers`, `door-exit`; po trzy teksty na węzeł (naprowadzenie, konkret, rozwiązanie z dokładną wartością). `solution` to pełne przejście od `coat` do `door-exit`.

Słownik: nazwy pokoi i przedmiotów, 30 tekstów podpowiedzi, teksty interfejsu z prefiksem `ui.` (m.in. `ui.start`, `ui.continue`, `ui.restart`, `ui.back`, `ui.hint`, `ui.mute`, `ui.rotate`, `ui.escaped`, `ui.time`, `ui.hintsUsed`, `ui.noWebgl`, `ui.confirm`).

- [ ] **Step 1: Testy.**

```ts
test('watchmaker level is valid', () => expect(validateLevel(watchmaker)).toEqual([]));
test('solution escapes without a single rejected action', () => {
  const r = playSolution(watchmaker);
  expect(r.state.escaped).toBe(true);
  expect(r.rejected).toEqual([]);
});
test('inventory is empty at the end (every item used)', () =>
  expect(playSolution(watchmaker).state.inventory).toEqual([]));
test('has 3 rooms and the pinned puzzle values', () => {
  expect(watchmaker.rooms.map(r => r.id)).toEqual(['hall', 'study', 'workshop']);
  const mech = (id: string) => watchmaker.nodes.find(n => n.id === id)!.mechanism;
  expect(mech('study-lock')).toMatchObject({ kind: 'code', code: '352' });
  expect(mech('wall-clock-dial')).toMatchObject({ kind: 'dial', target: 275, step: 5 });
  expect(mech('bookshelf')).toMatchObject({ order: ['blue', 'red', 'yellow', 'green'] });
  expect(mech('machine-levers')).toMatchObject({ order: ['c', 'a', 'b'] });
});
test('clues match the answers they point to', () => {
  const p = (id: string) => watchmaker.nodes.find(n => n.id === id)!.params as any;
  expect([p('picture-1').birds, p('picture-2').birds, p('picture-3').birds].join('')).toBe('352');
  expect(p('grandfather-clock').minutes).toBe(275);
  expect(p('rug').stripes).toEqual(['blue', 'red', 'yellow', 'green']);
  expect(p('blueprint').order).toEqual(['c', 'a', 'b']);
});
// tests/i18n.test.ts
test('every TextKey used by every level exists in pl', …);  // rooms.name, items.name, hints.texts, title
test('t returns the key itself for a missing key', …);
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Napisać dane i słownik.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: watchmaker house level data and Polish texts`.

### Task 6: Gra jako całość — zapis, czas, subskrypcje

**Files:**
- Create: `src/app/save.ts`, `src/app/game.ts`
- Test: `tests/app/save.test.ts`, `tests/app/game.test.ts`

**Interfaces:**
- Produces:

```ts
// save.ts
export const SAVE_VERSION = 1;
export interface SavedGame { version: number; state: GameState; elapsedMs: number }
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export function loadSave(storage: StorageLike | null, levelId: Id): SavedGame | null;   // klucz: `escape.save.${levelId}`
export function writeSave(storage: StorageLike | null, save: SavedGame): void;
export function clearSave(storage: StorageLike | null, levelId: Id): void;
export function safeStorage(): StorageLike | null;   // window.localStorage albo null, gdy dostęp rzuca wyjątek

// game.ts
export interface Game {
  readonly level: LevelDef;
  getState(): GameState;
  getElapsedMs(): number;
  dispatch(action: Action): GameEvent[];
  subscribe(fn: (events: GameEvent[], state: GameState) => void): () => void;
  pause(): void; resume(): void;
  restart(): void;
}
export function createGame(level: LevelDef, opts: { storage: StorageLike | null; now: () => number; resume: boolean }): Game;
```

Zachowanie: `loadSave` zwraca `null`, gdy brak wpisu, JSON jest błędny, `version !== SAVE_VERSION`, `state.levelId` się nie zgadza, brakuje któregoś pola `GameState` albo `storage` rzuca. `writeSave`/`clearSave` połykają wyjątki. `createGame` z `resume: true` zaczyna od zapisu, jeśli jest. `dispatch` zapisuje po każdej akcji, która zwróciła zdarzenia; po `escaped` czyści zapis i zatrzymuje czas. Czas liczony z `now()` tylko między `resume()` a `pause()`; gra startuje wznowiona.

- [ ] **Step 1: Testy.** `save.test.ts`: zapis→odczyt zwraca to samo; zła wersja → `null`; śmieciowy JSON → `null`; brak pola `solved` → `null`; `storage = null` → `loadSave` zwraca `null`, `writeSave` nie rzuca; magazyn, którego `setItem` rzuca → `writeSave` nie rzuca. `game.test.ts` (z fałszywym zegarem i magazynem w pamięci): `dispatch` powiadamia subskrybentów; po `tap coat` zapis zawiera `small-key`; nowa gra z `resume: true` ma ten sam stan i czas; `pause()` → upływ 10 s → `resume()` → upływ 5 s daje `getElapsedMs() === 5000` (plus czas sprzed pauzy); po przejściu `watchmaker.solution` zapis jest wyczyszczony i czas przestaje rosnąć; `restart()` wraca do `initialState` i zeruje czas; gra z `storage: null` przechodzi całe `solution`.
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementacja.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: game session with save and timer`.

### Task 7: Scena 3D — szare bryły, kamera, dotyk

Cel: cały dom widoczny jako proste pudełka w kolorach roboczych, da się po nim poruszać i stukać. Wygląd przychodzi w Task 9.

**Files:**
- Create: `src/app/navigation.ts`, `src/scene/renderer.ts`, `src/scene/cameraRig.ts`, `src/scene/picking.ts`, `src/scene/roomBuilder.ts`, `src/scene/sceneController.ts`, `src/scene/palette.ts`, `src/scene/prefabs/index.ts`, `src/scene/prefabs/placeholder.ts`
- Test: `tests/app/navigation.test.ts`, `tests/scene/picking.test.ts`

**Interfaces:**
- Consumes: `Game`, `LevelDef`, `NodeDef`, `GameEvent`.
- Produces:

```ts
// navigation.ts — czysta logika, bez three
export interface NavState { room: Id; focus: Id[] }           // focus: stos zbliżeń, od najpłytszego
export type TapOutcome = { kind: 'focus'; nav: NavState } | { kind: 'act'; node: Id } | { kind: 'ignore' };
export function onTap(level: LevelDef, nav: NavState, node: Id, solved: Id[]): TapOutcome;
export function back(nav: NavState): NavState;                // zdejmuje jedno zbliżenie; na pustym stosie bez zmian
export function enterRoom(room: Id): NavState;                // { room, focus: [] }

// prefabs/index.ts
export interface PrefabInstance {
  object: THREE.Object3D;
  parts?: Record<Id, THREE.Object3D>;                         // części sekwencji, klikalne osobno
  onEvent?(e: GameEvent, done: () => void): void;             // animacja; done() po zakończeniu
  setState?(solved: boolean): void;                           // ustawienie bez animacji (wczytanie zapisu)
}
export type Prefab = (node: NodeDef, palette: Palette) => PrefabInstance;
export function registerPrefab(name: string, p: Prefab): void;
export function getPrefab(name: string): Prefab;              // nieznana nazwa → placeholder

// picking.ts
export function expandToMinSize(rect: { x: number; y: number; w: number; h: number }, min: number): { x: number; y: number; w: number; h: number };
export function pick(x: number, y: number, candidates: { id: string; rect: {x:number;y:number;w:number;h:number}; depth: number }[]): string | null;

// sceneController.ts
export interface SceneController {
  screenRect(nodeOrPart: Id): { x: number; y: number; w: number; h: number } | null;  // do testów e2e
  getNav(): NavState;
  back(): void;
  onNodeAction(fn: (node: Id, part?: Id) => void): void;     // wywoływane z węzłem z wyniku 'act'
  dispose(): void;
}
export function createScene(canvas: HTMLCanvasElement, game: Game): SceneController;
```

Zachowanie `onTap`, w tej kolejności:
1. Węzły z `prefab: 'none'` nie mają własnej bryły; scena nigdy nie zgłasza ich stuknięcia. Jeśli stuknięty węzeł jest w `solved` i ma nierozwiązane dziecko (`parent` = ten węzeł) z `prefab: 'none'`, celem staje się to dziecko.
2. Cel z `parent`, którego nie ma na stosie `focus` → `ignore`.
3. Cel z `view`, który nie jest szczytem stosu → `focus` (dopisany na stos).
4. W pozostałych przypadkach → `act` z identyfikatorem celu.

Drzwi nie mają `view`, więc zawsze dają `act`; czy są otwarte, rozstrzyga silnik.

Zachowanie `pick`: każdy prostokąt najpierw `expandToMinSize(rect, 44)` wokół środka; spośród zawierających punkt wygrywa najmniejsza `depth`; brak → `null`.

Scena: jeden pokój naraz (pokój z `state.room`); zmiana pokoju przez krótkie ściemnienie. Kamera perspektywiczna w `RoomDef.view`; przeciągnięcie palcem w poziomie obraca ją w zakresie ±35°, w zbliżeniu ±10°; przejścia 400 ms z wygładzeniem. Stuknięcie = `pointerup` w odległości < 10 px od `pointerdown` i < 400 ms. W trakcie animacji przejścia kamery stuknięcia są ignorowane. Render na żądanie: klatka tylko gdy trwa animacja, ruch kamery lub zmienił się rozmiar. `setPixelRatio(Math.min(devicePixelRatio, 2))`. Brak WebGL → `createScene` rzuca `Error('no-webgl')`; `webglcontextlost` → `preventDefault` i nakładka `ui.noWebgl`, `webglcontextrestored` → przebudowa pokoju ze stanu gry. `?fps` w adresie pokazuje licznik klatek.

- [ ] **Step 1: Testy.** `navigation.test.ts` na `watchmaker`: stuknięcie `dresser` z pustym stosem → `focus` ze stosem `['dresser']`; drugie stuknięcie → `act`; `study-lock` (bez `view`) → `act` z `node: 'study-lock'`; `wall-clock-mount` na szczycie stosu i w `solved` → `act` z `node: 'wall-clock-dial'`; to samo, gdy `wall-clock-mount` nie jest w `solved` → `act` z `node: 'wall-clock-mount'`; `door-study` → `act`; `back` zdejmuje jeden; `back` na pustym bez zmian. `picking.test.ts`: prostokąt 10×10 jest trafiany 20 px od środka; z dwóch nakładających się wygrywa bliższy; punkt poza wszystkimi → `null`.
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementacja logiki czystej, potem sceny z klockiem `placeholder` (pudełko 0.5 m w kolorze zależnym od rodzaju mechanizmu, części sekwencji jako osobne małe pudełka). `main.ts`: `createGame(watchmaker, …)` + `createScene`, `onNodeAction` wysyła `tap` (a dla części sekwencji `press`).
- [ ] **Step 4:** `npm test` — PASS; `npm run build` — bez błędów.
- [ ] **Step 5: Sprawdzenie w przeglądarce.** `npm run dev`, Playwright w widoku 390×844: zrzut ekranu przedpokoju pokazuje podłogę, ściany i pudełka; stuknięcie w `screenRect('dresser')` zmienia `getNav().focus` na `['dresser']`.
- [ ] **Step 6:** Commit `feat: grey-box 3D scene with camera navigation and picking`.

### Task 8: Interfejs i pełna rozgrywka

**Files:**
- Create: `src/ui/ui.css`, `src/ui/hud.ts`, `src/ui/inventory.ts`, `src/ui/codePad.ts`, `src/ui/dialPad.ts`, `src/ui/hintPanel.ts`, `src/ui/menu.ts`, `src/ui/endScreen.ts`, `playwright.config.ts`
- Modify: `src/main.ts`, `index.html`
- Test: `tests/e2e/playthrough.spec.ts`

**Interfaces:**
- Consumes: `Game`, `SceneController`, `t`.
- Produces: każdy moduł UI eksportuje `mountX(root: HTMLElement, deps): { destroy(): void }`. `main.ts` wystawia `window.__escape = { game, scene }` tylko gdy adres zawiera `?debug`.

Zachowanie:
- Menu startowe: tytuł, „Graj" (`ui.start`); gdy istnieje zapis — „Kontynuuj" i „Od nowa".
- HUD: przycisk wstecz (widoczny, gdy `focus` niepusty; woła `scene.back()`), czas `mm:ss` odświeżany co sekundę, przycisk podpowiedzi, przycisk wyciszenia.
- Ekwipunek: pasek 5 pól u dołu, pola 56 px. Stuknięcie pola wysyła `select` (ponowne stuknięcie zaznaczonego → `select null`). Zaznaczone pole ma wyraźną ramkę. Ikony przedmiotów na razie jako tekst nazwy; Task 9 podmienia na rysunki.
- `codePad`: otwiera się, gdy `onNodeAction` dotyczy węzła `code`. Trzy bębenki cyfr z przyciskami góra/dół (pola ≥ 44 px), nad każdym symbol z `params.symbols`, przycisk `ui.confirm` wysyła `enterCode`. Po `rejected` panel drga i zostaje otwarty; po `solved` zamyka się.
- `dialPad`: dla węzła `dial`. Przyciski −5/+5 min i −1/+1 godz., podgląd godziny `h:mm`, `ui.confirm` wysyła `setDial`. Każda zmiana jest też przekazywana do klocka zegara (podgląd wskazówek na żywo).
- `hintPanel`: stuknięcie `?` wysyła `hint` i pokazuje tekst; panel podaje stopień „1/3".
- Ekran końcowy po `escaped`: `ui.escaped`, czas, liczba podpowiedzi, „Zagraj ponownie".
- `visibilitychange`: ukrycie → `game.pause()`, powrót → `game.resume()`.
- Wszystkie nakładki respektują `env(safe-area-inset-*)`; `touch-action: none` na płótnie; `user-select: none`.

- [ ] **Step 1: Test e2e (ma nie przejść).** Projekt Playwright `mobile-chromium` (urządzenie `Pixel 7`) i `mobile-webkit` (`iPhone 14`); `webServer` uruchamia `npm run dev`. Projekt WebKit jest pomijany, gdy przeglądarka nie jest zainstalowana (w tym środowisku jest tylko Chromium — to znane odstępstwo od specyfikacji, odnotować w README).

```ts
test('real taps: take the key from the coat and open the dresser', async ({ page }) => {
  await page.goto('/?debug'); await page.getByText('Graj').tap();
  await tapNode(page, 'coat'); await tapNode(page, 'coat');            // zbliżenie, potem akcja (coat i dresser mają `view`)
  await expect(page.locator('[data-item="small-key"]')).toBeVisible();
  await page.getByRole('button', { name: /wstecz/i }).tap();
  await page.locator('[data-item="small-key"]').tap();
  await tapNode(page, 'dresser'); await tapNode(page, 'dresser');
  await expect(page.locator('[data-item="clock-hand"]')).toBeVisible();
});
test('code pad: entering 352 opens the study door', …);                 // przez prawdziwe przyciski bębenków
test('full solution through the debug hook shows the end screen', async ({ page }) => {
  await page.goto('/?debug'); await page.getByText('Graj').tap();
  await page.evaluate(() => { const { game } = (window as any).__escape; for (const a of game.level.solution) game.dispatch(a); });
  await expect(page.getByText(/Uciekłeś|Udało/)).toBeVisible();
});
test('reload offers Continue and restores inventory', …);
test('every interactive overlay button is at least 44x44 px', …);       // boundingBox wszystkich button w UI
```

`tapNode(page, id)` czyta `__escape.scene.screenRect(id)` i stuka w środek.

- [ ] **Step 2:** `npm run e2e -- --trace off` — FAIL.
- [ ] **Step 3:** Implementacja UI i spięcie w `main.ts`.
- [ ] **Step 4:** `npm test` i `npm run e2e -- --trace off` — PASS (Chromium).
- [ ] **Step 5:** Commit `feat: HUD, inventory, puzzle pads and full playthrough`.

### Task 9: Wygląd „Domu zegarmistrza" — klocki, światło, animacje

**Files:**
- Modify: `src/scene/palette.ts`, `src/scene/roomBuilder.ts`, `src/ui/inventory.ts`, `src/ui/ui.css`
- Create: `src/scene/prefabs/{door,coatRack,dresser,picture,grandfatherClock,codeLock,rug,bookshelf,wallClock,blueprint,machine,decor}.ts`, `src/scene/itemIcons.ts`
- Test: `tests/scene/prefabs.test.ts`, `tests/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: `Prefab`, `PrefabInstance`, `registerPrefab`, `Palette`.
- Produces: zarejestrowane klocki o nazwach z tabeli Task 5; `itemIcon(item: Id): SVGElement`.

Wytyczne wyglądu (ze specyfikacji): low-poly, płaskie cieniowanie (`flatShading`), ciepła paleta drewna i mosiądzu z jednym chłodnym akcentem (granat za oknem), wieczorne światło lamp. Światła: jedno otaczające (hemisphere) + najwyżej dwa punktowe na pokój; bez `castShadow`; pod meblami ciemne plamy „fałszywego cienia" z płaskich kół. Geometrie i materiały współdzielone między instancjami.

Wymagania czytelności wskazówek (to one niosą zagadki):
- `picture`: ptaki jako wyraźne sylwetki, policzalne w zbliżeniu na ekranie 390 px; symbol na ramie identyczny z symbolem nad bębenkiem zamka.
- `grandfatherClock` i `wallClock`: tarcza z 12 kreskami, wskazówki godzinowa i minutowa różnej długości; 275 min pokazuje jednoznacznie 4:35.
- `rug`: cztery pasy w kolorach ksiąg, czytane od lewej z domyślnego widoku pokoju; `bookshelf`: cztery księgi tych samych kolorów wśród szarych, każda jako osobna `part`.
- `blueprint`: trzy dźwignie oznaczone literami A, B, C i ponumerowane 1–3 w kolejności `c, a, b`; `machine`: dźwignie z tymi samymi literami jako `parts`.
- Kolory rozróżnialne także kształtem lub znakiem (znaczek na grzbiecie księgi i na pasie dywanu), żeby zagadka nie zależała od widzenia barw.

Animacje (`onEvent`): szuflada wysuwa się, drzwi uchylają, księga wsuwa się przy `sequenceProgress` i wszystkie wracają przy `sequenceReset`, skrytka regału odsuwa się, wskazówka pojawia się na zegarze, klapka zegara otwiera się, zębatki maszyny kręcą się po `solved`, dźwignia przechyla się, element drga przy `rejected`. Każda ≤ 700 ms. `setState(true)` ustawia stan końcowy bez animacji.

- [ ] **Step 1: Testy.** `prefabs.test.ts` (Three działa w Node bez WebGL): dla każdego węzła `watchmaker` `getPrefab(node.prefab)` nie jest placeholderem (poza `none`); instancja ma `object`; dla węzłów `sequence` `parts` ma dokładnie klucze z `mechanism.parts`; `setState(true)` nie rzuca; łączna liczba trójkątów pokoju < 40 000. `visual.spec.ts`: zrzut ekranu każdego pokoju i trzech zbliżeń (obraz, dywan+regał, schemat) zapisany do `test-results/`; asercja, że zrzut nie jest jednolity (odchylenie jasności > 10).
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Zbudować klocki i światło. Po każdym pokoju obejrzeć zrzuty ekranu i poprawić czytelność wskazówek.
- [ ] **Step 4:** `npm test`, `npm run e2e -- --trace off` — PASS. Przejrzeć zrzuty: każda wskazówka odczytywalna.
- [ ] **Step 5:** Commit `feat: watchmaker house visuals, lighting and animations`.

### Task 10: Dźwięk, PWA, obrót ekranu, wydajność

**Files:**
- Create: `src/app/audio.ts`, `src/ui/rotateNotice.ts`, `public/icon.svg`, `scripts/make-icons.mjs`, `README.md`
- Modify: `vite.config.ts`, `index.html`, `src/main.ts`, `src/ui/hud.ts`
- Test: `tests/app/audio.test.ts`, `tests/e2e/pwa.spec.ts`

**Interfaces:**
- Produces: `createAudio(storage: StorageLike | null): { play(name: SoundName): void; setMuted(m: boolean): void; isMuted(): boolean; unlock(): void }`; `type SoundName = 'tap' | 'take' | 'unlock' | 'reject' | 'tick' | 'gear' | 'win'`; `soundFor(e: GameEvent): SoundName | null`.

Zachowanie:
- Dźwięki z oscylatorów i szumu Web Audio, każdy ≤ 600 ms. `AudioContext` tworzony w `unlock()`, wołanym przy pierwszym `pointerdown`. Brak Web Audio → wszystkie metody nic nie robią.
- `soundFor`: `taken`/`given` → `take`; `solved` → `unlock`; `rejected`/`sequenceReset` → `reject`; `sequenceProgress` → `tick`; `escaped` → `win`; reszta → `null`. Rozwiązanie `machine-levers` dodatkowo `gear`.
- Wyciszenie w `localStorage` pod `escape.muted`.
- PWA: `vite-plugin-pwa`, `registerType: 'autoUpdate'`, precache wszystkich plików budowania; manifest: `name` „Escape", `display: 'standalone'`, `orientation: 'portrait'`, `background_color` i `theme_color` z palety, ikony 192 i 512 px generowane z `public/icon.svg` skryptem (Playwright → PNG). Meta `apple-mobile-web-app-capable` i `apple-touch-icon`.
- `rotateNotice`: gdy `innerWidth > innerHeight` i ekran jest dotykowy — pełnoekranowa nakładka `ui.rotate` i `game.pause()`; po powrocie do pionu znika i `game.resume()`.
- Wydajność: przy `?fps` zmierzyć w Chromium z czterokrotnym spowolnieniem CPU; jeśli < 30 kl./s — obniżyć pixel ratio do 1.5 i uprościć geometrie. Bezczynna scena nie renderuje klatek (licznik klatek stoi).
- README: jak uruchomić, testować, zbudować; jak dodać nowy dom (nowy plik w `src/levels`, rejestracja w `LEVELS`, test jak w Task 5); odstępstwo WebKit.

- [ ] **Step 1: Testy.** `audio.test.ts`: tabela `soundFor` jak wyżej; wyciszenie zapisuje i odczytuje; `play` bez `unlock` nie rzuca. `pwa.spec.ts` na `npm run build && vite preview`: manifest dostępny i ma `orientation: 'portrait'`; po pierwszym załadowaniu i przejściu w tryb offline (`context.setOffline(true)`) przeładowanie pokazuje menu; widok 844×390 z dotykiem pokazuje tekst `ui.rotate`; 2 s po ostatniej interakcji liczba wyrenderowanych klatek (`renderer.info.render.frame` przez `__escape`) się nie zmienia.
- [ ] **Step 2:** testy — FAIL.
- [ ] **Step 3:** Implementacja.
- [ ] **Step 4:** `npm test`, `npm run e2e -- --trace off`, `npm run build` — PASS.
- [ ] **Step 5:** Commit `feat: audio, PWA, rotate notice and performance pass`.

### Task 11: Publikacja na GitHub Pages

Właściciel zgodził się na publiczny adres (2026-11-28).

**Files:**
- Create: `.github/workflows/pages.yml`
- Modify: `README.md`

Zachowanie: workflow uruchamiany przy `push` na gałąź `claude/escape-room-phone-game-7fs561` i `main` oraz ręcznie (`workflow_dispatch`). Kroki: checkout, Node 22, `npm ci`, `npm test`, `npm run build`, `actions/configure-pages`, `actions/upload-pages-artifact` z katalogu `dist`, `actions/deploy-pages`. Uprawnienia: `contents: read`, `pages: write`, `id-token: write`. Testy e2e nie są częścią workflow.

- [ ] **Step 1:** Napisać workflow i dopisać w README adres gry oraz to, że w ustawieniach repozytorium źródłem Pages musi być „GitHub Actions".
- [ ] **Step 2:** Push; sprawdzić wynik przebiegu workflow. Jeśli wdrożenie odpada, bo Pages nie jest włączone w ustawieniach repozytorium albo gałąź nie jest dopuszczona w środowisku `github-pages`, nie obchodzić tego — zgłosić właścicielowi, co ma kliknąć.
- [ ] **Step 3:** Po udanym wdrożeniu otworzyć adres w Playwright (Pixel 7) i potwierdzić, że pokazuje się menu.
- [ ] **Step 4:** Commit `ci: deploy to GitHub Pages`.

---

## Poza planem

- Test na prawdziwym telefonie właściciela i decyzja o dokładaniu zagadek — po Task 10.
- Tryb wieloosobowy, drugi dom, swobodne chodzenie.
