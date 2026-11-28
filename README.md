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
npm run icons                    # ikony PNG i favicon z art/icon.png (po zmianie ikony)
npm run menu-bg                  # public/menu-bg.jpg (tło menu) z art/menu-bg.png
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

Zapis gry jest sprawdzany względem poziomu (pokój, przedmioty, węzły, części sekwencji, poziomy
podpowiedzi); niezgodny zapis menu pomija i nie proponuje „Kontynuuj". Po zmianie identyfikatorów
pokoi, przedmiotów, węzłów lub części w istniejącym domu podbij `SAVE_VERSION` w `src/app/save.ts`,
żeby stare zapisy zostały odrzucone wprost.

## Grafiki

Wszystkie obrazki 2D w grze mają pochodzić z generatora grafik („AGY"); meble 3D zostają budowane
w kodzie. Źródła leżą w `art/` i `art/batch2/` i są w repozytorium.

- `art/icon.png` — ikona aplikacji; `npm run icons` robi z niej ikony PWA, ikonę dla iOS i favicon.
- `art/menu-bg.png` — warsztat za menu startowym; `npm run menu-bg` robi `public/menu-bg.jpg`.
- `art/promo.png` — grafika promocyjna 1376 × 768, w grze nieużywana.
- `art/batch2/` — grafiki w grze. `npm run art` robi z nich małe pliki w `public/art/` (ikony
  przedmiotów 256 × 256 PNG z przyciętym marginesem tła, obrazy do 800 px szerokości JPEG, tekstury
  512 × 512 JPEG, każdy plik do 120 KB) i zapisuje `src/art-manifest.ts`, czyli listę grafik, które
  istnieją. Wszystko, czego brakuje, gra rysuje dalej po staremu w kodzie.

Oczekiwane nazwy plików w `art/batch2/` (dokładnie takie):

| Plik | Co to jest | Stan |
| --- | --- | --- |
| `item-key-small.png`, `item-clock-hand.png`, `item-gear.png`, `item-key-iron.png` | ikony przedmiotów (1024², jeden przedmiot na jednolitym kremowym tle) | są, używane w ekwipunku |
| `item-key-brass.png` | ikona mosiężnego klucza | **brak** — na razie rysunek SVG |
| `painting-3.png`, `painting-5.png` | pejzaże 1200 × 896 z 3 i 5 ptakami | są, ale czekają na `painting-2.png` |
| `painting-2.png` | pejzaż z 2 ptakami | **brak** |
| `tex-floor.png` | deski podłogi (1024², kafelkowana) | jest, używana na podłodze |
| `tex-wall.png` | tekstura ściany | obecna jest odrzucona (zła jakość); **czeka na lepszą** |
| `tex-wood.png` | tekstura drewna | **brak** (po dodaniu trafi do manifestu; meble jej jeszcze nie używają) |
| `clock-face.png` | tarcza zegara bez wskazówek | **brak** (j.w., zegary jej jeszcze nie używają) |
| `blueprint-paper.png` | papier planu maszyny | **brak** (j.w., plan jeszcze jej nie używa) |

Po dorzuceniu brakującego pliku pod tą nazwą wystarczy `npm run art` (i commit `public/art/` oraz
`src/art-manifest.ts`). Ikony przedmiotów, podłoga i ściany od razu biorą nową grafikę.

Obrazy na ścianie przedpokoju działają na zasadzie **wszystko albo nic**: gra pokazuje wygenerowane
pejzaże tylko wtedy, gdy jest pejzaż dla każdej liczby ptaków użytej na obrazach domu (dziś 2, 3 i
5), żeby nie mieszać dwóch stylów obok siebie. Liczba ptaków to wskazówka do zagadki, więc pejzaż
`painting-N.png` musi mieć dokładnie N wyraźnych ptaków. Odrzucony plik wpisuje się do listy `SKIP`
w `scripts/make-art.mjs` (po skrócie SHA-256, więc lepsza wersja pod tą samą nazwą przejdzie sama).

## Architektura

- `src/engine` — czysta logika: `reduce(level, state, action)`, podpowiedzi, walidacja; bez DOM i Three.js.
- `src/levels` — dane domów (`LevelDef`) i rejestr `LEVELS`.
- `src/app` — spina całość: gra (stan + zapis + czas), nawigacja, dźwięk Web Audio, PWA.
- `src/scene` — Three.js: pokoje budowane z danych, kamera, dotyk, animacje; renderuje tylko przy zmianie.
- `src/ui` — HTML/CSS nad sceną: menu, HUD, ekwipunek, zamki, podpowiedzi, ekran „obróć telefon".

## Znane odstępstwo

Automatyczne testy w przeglądarce działają tylko na Chromium (Android), bo WebKit nie jest dostępny
w środowisku budowania. Projekt `mobile-webkit` jest zdefiniowany, ale bez WebKita nic nie
uruchamia. Działanie na iPhonie potwierdzamy na prawdziwym urządzeniu.

## Publikacja

Gra publikuje się na GitHub Pages przez `.github/workflows/pages.yml` (push na gałąź główną projektu
lub uruchomienie ręczne). Wymaga jednorazowego ustawienia w repozytorium:
**Settings → Pages → Source: „GitHub Actions"**. Gra działa pod dowolną podścieżką (`base: './'`).
