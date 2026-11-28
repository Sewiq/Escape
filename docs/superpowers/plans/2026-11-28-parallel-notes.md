# Escape solo v1 — uzupełnienia do planu (praca równoległa)

Uzupełnia `2026-11-28-escape-solo-v1.md`. Gdzie ten plik mówi inaczej niż plan, wiąże ten plik.

## Układ współrzędnych i widoki (decyzja kontrolera, wiąże Task 5, 7, 9)

- Początek układu pokoju: środek podłogi. Oś x w prawo, y w górę, z w stronę domyślnej kamery. `RoomDef.size` = [szerokość x, wysokość y, głębokość z], metry.
- Domyślna kamera pokoju stoi przy ścianie +z i patrzy w stronę −z. Meble stoją przy ścianach −z (tylna), −x (lewa) i +x (prawa); ściana +z jest za plecami gracza i nie ma na niej nic interaktywnego.
- `NodeDef.position` to punkt zaczepienia klocka: dla mebli stojących — środek podstawy na podłodze (y = 0); dla wiszących (obraz, zegar ścienny, zamek, wieszak) — środek obiektu na ścianie.
- `rotationY = 0` oznacza przód klocka zwrócony w +z (do kamery). Klocek przy lewej ścianie ma `rotationY = Math.PI / 2` (przód w +x), przy prawej `-Math.PI / 2`.
- `RoomDef.view`: kamera w punkcie (0, `height`, `distance`) względem środka pokoju, patrzy na (0, `height` − 0.2, 0); `yaw` (domyślnie 0) obraca ją wokół osi y.
- `NodeDef.view` (zbliżenie): kamera `distance` metrów przed przodem klocka, na wysokości `height` (bezwzględne y), patrzy na klocek na tej wysokości; `yaw` to dodatkowy obrót.
- Węzeł z `prefab: 'none'` nie ma własnej bryły, ma `parent` i tę samą `position` co rodzic; nie ma `view`.

## Ustalenia po etapach 1–5

- Drzwi z kluczem prowadzące do pokoju: pierwsze stuknięcie z kluczem tylko odblokowuje (zdarzenia `itemUsed`, `solved`), drugie przechodzi (`moved`). Drzwi `EXIT` kończą grę od razu przy odblokowaniu.
- Zbliżenie na dywan (`rug`) musi patrzeć w dół: dla węzłów leżących na podłodze kamera zbliżenia stoi nad węzłem i patrzy pod kątem ok. 60° w dół.
- Przyjęte szerokości mebli (dane poziomu sprawdzano pod kątem nakładania przy tych wymiarach): komoda 1 m, wieszak 0.6 m, biurko 1.2 m, regał 1.2 m, maszyna 1.4 m, drzwi 1 m. Klocki trzymają się tych wymiarów (±10%).
- Dekoracje w danych poziomu używają klocków `desk`, `lamp`, `window`, `workbench`, `shelf` (węzły `clue` bez `view`).
- `window.__escape = { game, scene }` jest wystawiane, gdy adres zawiera `?debug`.
- Playwright: devDependency `@playwright/test` przypięte dokładnie do `1.63.0` (zgodne z przeglądarką w środowisku); nigdy `playwright install`.
- Wspólne typy sceny i interfejsu mieszkają w `src/scene/api.ts` (`NavState`, `TapOutcome`, `SceneController`, `PrefabInstance`, `Prefab`, `Palette`). Pozostałe moduły importują je stamtąd; `src/app/navigation.ts` i `src/scene/prefabs/index.ts` re-eksportują swoje.

## Podział pracy równoległej

Każda sesja pracuje na własnej gałęzi, dotyka tylko swoich plików, nie otwiera pull requestów. Koordynator scala gałęzie do `claude/escape-room-phone-game-7fs561`.

| Sesja | Gałąź | Własne pliki |
|---|---|---|
| Scena | `claude/escape-scene` | `src/app/navigation.ts`, `src/scene/{renderer,cameraRig,picking,roomBuilder,sceneController}.ts`, `tests/app/navigation.test.ts`, `tests/scene/picking.test.ts`, `src/main.ts`, `index.html` |
| Klocki | `claude/escape-prefabs` | `src/scene/palette.ts`, `src/scene/prefabs/*` (poza `index.ts`: tylko dopisanie rejestracji), `src/scene/itemIcons.ts`, `tests/scene/prefabs.test.ts`, `dev/prefab-viewer.*` |
| Interfejs | `claude/escape-ui` | `src/ui/*`, `tests/ui/*` |
| Dźwięk i Pages | `claude/escape-audio-pages` | `src/app/audio.ts`, `tests/app/audio.test.ts`, `.github/workflows/pages.yml` |

Po scaleniu: spięcie w `src/main.ts`, testy e2e (plan, Task 8), oświetlenie i dopracowanie wyglądu (Task 9), PWA i obrót ekranu (Task 10), publikacja (Task 11).
