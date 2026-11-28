# Escape

Escape room 3D na telefon. Pierwszy dom, „Dom zegarmistrza", to trzy pokoje i siedem zagadek do
rozwiązania stukaniem w meble i przedmioty. Gra działa w przeglądarce (iPhone Safari, Android
Chrome) w pionie, da się ją zainstalować na ekranie głównym (PWA) i po pierwszym uruchomieniu
działa bez internetu. Postęp zapisuje się w przeglądarce.

## Uruchomienie

```sh
npm ci
npm run dev          # serwer deweloperski Vite; adres pokaże się w konsoli
```

Dopisanie `?debug` do adresu wystawia `window.__escape = { game, scene }` (używają tego testy).

## Testy i budowanie

```sh
npm test                         # testy jednostkowe (Vitest)
npm run e2e -- --trace off       # testy w przeglądarce na serwerze deweloperskim (Playwright)
npm run e2e:pwa -- --trace off   # PWA na zbudowanej wersji: manifest, offline, obrót, podścieżka
npm run build                    # sprawdzenie typów + build do dist/
npx vite preview                 # podgląd zbudowanej wersji
npm run icons                    # ikony PNG i favicon z art/icon-source.jpg (po zmianie grafiki)
npm run art                      # tło menu public/menu-bg.jpg z art/workshop-dark.jpg
```

Nigdy nie uruchamiaj `playwright install` — Chromium jest już zainstalowany w środowisku.

## Jak dodać nowy dom

1. Nowy plik w `src/levels/`, np. `src/levels/lighthouse.ts`, eksportujący `LevelDef`
   (pokoje, węzły, mechanizmy, rozwiązanie). Wzór: `src/levels/watchmaker.ts`.
2. Rejestracja w `LEVELS` w `src/levels/index.ts`.
3. Test poziomu jak `tests/levels/watchmaker.test.ts`: `validateLevel(level)` zwraca `[]`,
   a `playSolution(level)` kończy grę (`state.escaped`) bez odrzuconych akcji — to dowód, że dom da
   się przejść i nie da się go zablokować.
4. Teksty widoczne dla gracza tylko w `src/i18n/pl.ts`; w danych poziomu same klucze.
5. Nowe meble (klocki): plik w `src/scene/prefabs/`, import w `src/scene/prefabs/all.ts`.
6. Zmiana identyfikatorów w istniejącym domu (pokoje, przedmioty, węzły, części sekwencji) wymaga
   podbicia `SAVE_VERSION` w `src/app/save.ts`. Zapis niepasujący do poziomu i tak jest odrzucany
   (menu nie pokaże „Kontynuuj"), ale nowa wersja usuwa stare zapisy jawnie.

## Architektura

- `src/engine` — czysta logika: `reduce(level, state, action)`, podpowiedzi, walidacja; bez DOM i Three.js.
- `src/levels` — dane domów (`LevelDef`) i rejestr `LEVELS`.
- `src/app` — spina całość: gra (stan + zapis + czas), nawigacja, dźwięk Web Audio, PWA.
- `src/scene` — Three.js: pokoje budowane z danych, kamera, dotyk, animacje; renderuje tylko przy zmianie.
- `src/ui` — HTML/CSS nad sceną: menu, HUD, ekwipunek, zamki, podpowiedzi, ekran „obróć telefon".

## Grafika

Ikona i tło menu to grafiki dostarczone przez właściciela projektu (`art/`). Pliki w `public/`
powstają z nich skryptami `npm run icons` i `npm run art`; tło menu jest tylko pod menu startowym.

## Znane odstępstwo

Automatyczne testy w przeglądarce działają tylko na Chromium (Android), bo WebKit nie jest dostępny
w środowisku budowania. Projekt `mobile-webkit` jest zdefiniowany, ale bez WebKita nic nie
uruchamia. Działanie na iPhonie potwierdzamy na prawdziwym urządzeniu.

## Publikacja

Gra publikuje się na GitHub Pages przez `.github/workflows/pages.yml` (push na gałąź główną projektu
lub uruchomienie ręczne). Wymaga jednorazowego ustawienia w repozytorium:
**Settings → Pages → Source: „GitHub Actions"**. Gra działa pod dowolną podścieżką (`base: './'`).
