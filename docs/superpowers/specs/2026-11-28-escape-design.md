# Escape — projekt gry (wersja 1: tryb solo)

Data: 2026-11-28
Status: do akceptacji

## Zamiar i powód

Gra na telefon typu escape room. Każdy poziom to inny dom zaprojektowany
przez nas. W domu są wskazówki i mechanizmy; gracz łączy je, żeby się
wydostać. Docelowo gra ma być w pełnym 3D i mieć tryb wieloosobowy z
rolami graczy. Zaczynamy od wersji prostszej, ale takiej, która do tego
celu prowadzi bez przepisywania.

## Ustalone z właścicielem projektu

- Domy projektujemy my; gracze nie budują domów (brak edytora).
- Poziom = dom = jeden escape room.
- Zagadki trybu solo i trybu multi to osobne zestawy. Teraz robimy tylko solo.
- Cel to 3D; wolno zacząć od wersji mniej zaawansowanej.
- Wybrane podejście: proste 3D od początku, w przeglądarce (patrz Podejścia).
- Grafika ma być nowa, własna i animowana (ruchome mechanizmy).
- Zakres pierwszej wersji poniżej został przedstawiony i zaakceptowany.

## Cele

- Jeden kompletny, przyjemny w grze dom: 3 pokoje, 7 powiązanych zagadek,
  20–30 minut gry.
- Wygodna gra jedną ręką na telefonie, w pionie.
- Płynność: co najmniej 30 kl./s na telefonie średniej klasy.
- Nowy dom powstaje jako nowy plik danych, bez zmian w silniku.
- Każdy poziom ma automatyczny dowód, że da się go ukończyć.

## Poza zakresem (teraz)

- Tryb wieloosobowy i role.
- Konta, logowanie, serwer, rankingi online.
- Sklepy z aplikacjami, płatności, reklamy.
- Swobodne chodzenie po domu, zewnętrzne modele 3D.
- Edytor poziomów.

## Czego unikamy

- Zagadek, które da się rozwiązać tylko zgadywaniem albo stukaniem we
  wszystko po kolei. Każde rozwiązanie musi wynikać ze wskazówki obecnej
  w domu.
- Drobnych celów dotyku. Każdy element interaktywny ma na ekranie pole
  dotyku co najmniej 44×44 px.
- Sytuacji bez wyjścia: gracz nie może zużyć ani stracić przedmiotu tak,
  żeby poziom stał się nie do ukończenia.
- Podobieństwa do konkretnej istniejącej gry: nazwy, postacie, poziomy i
  styl graficzny są własne.
- Sprzęgnięcia logiki zagadek z wyświetlaniem. To zablokowałoby multi i
  późniejszą rozbudowę 3D.

## Podejścia

1. **2D teraz, 3D kiedyś.** Płaskie ilustrowane pokoje. Najszybszy start,
   ale przejście na 3D wymaga narysowania wszystkich poziomów od nowa.
2. **Proste 3D od początku, w przeglądarce — wybrane.** Pokoje z brył
   low-poly budowanych z kodu, kamera w ustalonych punktach. Od razu
   prawdziwe 3D; swobodne chodzenie i bogatsze modele dochodzą później bez
   przepisywania. Koszt: trzeba pilnować płynności na słabszych telefonach.
3. **Silnik gier (Unity/Godot).** Najwyższy sufit dla 3D i gotowa droga do
   sklepów, ale ciężkie narzędzia, wolna iteracja i brak możliwości
   bieżącego sprawdzania wyglądu w obecnym środowisku pracy.

Właściciel wybrał 2, bo celem jest 3D, a wariant 1 oznaczałby wyrzucenie
grafiki.

## Jak się gra

- Gracz widzi pokój z ustalonego punktu widzenia. Przesunięcie palcem w
  bok obraca widok w ograniczonym zakresie.
- Stuknięcie w mebel lub mechanizm przenosi kamerę płynnie do zbliżenia
  (np. biurko → szuflada → zamek). Przycisk „wstecz" cofa o jeden poziom.
- Przejście między pokojami: stuknięcie w otwarte drzwi.
- Ekwipunek to pasek u dołu ekranu. Stuknięcie przedmiotu go zaznacza;
  następne stuknięcie w element sceny próbuje go użyć. Stuknięcie
  zaznaczonego przedmiotu ponownie pokazuje go w powiększeniu.
- Zła próba daje krótką, nieszkodliwą reakcję (drgnięcie, dźwięk), bez kar.
- Podpowiedzi: przycisk „?" daje trzy stopnie dla zagadki, nad którą gracz
  aktualnie może pracować: naprowadzenie, konkret, rozwiązanie.
- Czas jest mierzony, bez limitu. Ekran końcowy pokazuje czas i liczbę
  użytych podpowiedzi.
- Postęp zapisuje się automatycznie po każdej zmianie stanu. Po powrocie
  gracz wybiera „kontynuuj" albo „od nowa".

Szkic ekranu (pion):

```
┌───────────────────────┐
│ ‹ wstecz    12:41   ? │  górny pasek: cofnij, czas, podpowiedź
│                       │
│                       │
│      widok 3D         │
│      pokoju           │
│                       │
│                       │
├───────────────────────┤
│ [klucz] [wskaz.] [  ] │  ekwipunek
└───────────────────────┘
```

## Pierwszy dom: „Dom zegarmistrza"

Klimat (propozycja autora projektu, właściciel nie wskazał własnego):
ciepła tajemnica zamiast grozy. Wieczór, światło lamp, drewno i mosiądz,
za oknami granat. Dom ekscentrycznego zegarmistrza, w którym mechanizmy
są naturalną częścią wystroju. Styl: low-poly, płaskie cieniowanie,
ograniczona ciepła paleta z jednym chłodnym akcentem.

Pokoje: przedpokój, gabinet, warsztat.

Łańcuch zagadek:

1. **Płaszcz** (przedpokój): w kieszeni płaszcza na wieszaku jest mały kluczyk.
2. **Komoda** (przedpokój): kluczyk otwiera szufladę; w środku wskazówka zegara.
3. **Drzwi do gabinetu**: zamek z trzema cyframi. Cyfry to liczba ptaków
   na trzech obrazach w przedpokoju; kolejność wskazują symbole pod zamkiem,
   powtórzone na ramach obrazów.
4. **Regał** (gabinet): cztery kolorowe księgi trzeba wcisnąć w kolejności
   kolorów pasów na dywanie. Otwiera się skrytka z zębatką.
5. **Zegar ścienny** (gabinet): brakuje wskazówki. Po jej założeniu trzeba
   ustawić godzinę, na której stoi zegar stojący w przedpokoju. Otwiera się
   schowek z kluczem do warsztatu.
6. **Maszyna** (warsztat): brakuje zębatki. Po jej włożeniu trzeba
   przestawić trzy dźwignie w kolejności ze schematu leżącego na biurku w
   gabinecie. Maszyna rusza i wydaje mosiężny klucz.
7. **Drzwi wyjściowe** (przedpokój): mosiężny klucz otwiera wyjście.

Wiążący jest ten łańcuch siedmiu zagadek; 20–30 minut to szacunek, nie
wymóg. Po zbudowaniu domu właściciel gra w niego na telefonie i dopiero
wtedy decydujemy, czy dokładać warstwy wskazówek lub zagadki.

Szczegóły wyglądu wskazówek i dokładne wartości kodów dobiera budujący.
Warunek: każda wartość jest odczytywalna z otoczenia na ekranie telefonu.

## Budowa techniczna (decyzje autora projektu)

Właściciel powierzył wybory techniczne; poniższe są decyzjami autora.

- **Platforma:** aplikacja webowa instalowalna na ekranie głównym (PWA),
  działająca offline po pierwszym uruchomieniu. Orientacja pionowa.
- **Urządzenia:** obsługujemy oba światy: iPhone (Safari) i Android
  (Chrome), dwie ostatnie główne wersje systemu. Skutki dla iPhone'a: gry
  nie da się zablokować w pionie, więc w poziomie pokazujemy ekran „obróć
  telefon"; dźwięk rusza dopiero po pierwszym dotknięciu; test
  uruchomieniowy działa także na silniku WebKit. Telefon odniesienia dla
  płynności to telefon właściciela (patrz Otwarte).
- **Narzędzia:** TypeScript, Vite, Three.js. Testy logiki: Vitest. Test
  uruchomieniowy w przeglądarce: Playwright.
- **Trzy warstwy:**
  - *Silnik gry* — czysty TypeScript bez zależności od wyświetlania.
    Przyjmuje definicję poziomu i akcje gracza (stuknij element, użyj
    przedmiotu, wprowadź kod), zwraca nowy stan i listę zdarzeń (otwarto,
    podniesiono, odrzucono). To on rozstrzyga wszystkie reguły.
  - *Scena 3D* — Three.js. Buduje pokoje z definicji, odtwarza animacje w
    reakcji na zdarzenia silnika, zamienia dotyk na akcje. Nie zna reguł.
  - *Interfejs* — zwykły HTML/CSS nad sceną: ekwipunek, podpowiedzi, menu,
    ekran końcowy.
- **Poziom jako dane:** jeden moduł na dom. Opisuje pokoje, punkty
  widzenia kamery, elementy (z gotowych „klocków": drzwi, szuflada, zamek
  cyfrowy, zegar, dźwignia, obraz…, z parametrami), przedmioty, zagadki
  (warunek → skutki), podpowiedzi oraz przejście wzorcowe.
- **Klocki sceny:** funkcje budujące meble i mechanizmy z prostych brył,
  wielokrotnego użytku między domami. Bez zewnętrznych plików modeli.
- **Dowód ukończalności:** test odtwarza przejście wzorcowe poziomu przez
  sam silnik i sprawdza, że kończy się ucieczką. Drugi test sprawdza, że
  każdy przedmiot i każda zagadka są w tym przejściu użyte.
- **Zapis:** pamięć lokalna przeglądarki, z numerem wersji formatu. Zapis
  z niezgodną wersją jest odrzucany, gra zaczyna poziom od nowa.
- **Dźwięk:** efekty generowane w kodzie (Web Audio), bez plików
  dźwiękowych. Przełącznik wyciszenia zapamiętywany.
- **Język:** polski. Wszystkie teksty w jednym słowniku, żeby dało się
  dodać angielski.
- **Wydajność:** rozdzielczość renderowania ograniczona do 2× gęstości
  ekranu, mało świateł, bez cieni liczonych na żywo w pierwszej wersji,
  renderowanie tylko gdy coś się zmienia lub trwa animacja.
- **Miejsce na multi:** silnik jest deterministyczny i sterowany akcjami,
  więc te same akcje da się później przesyłać między graczami. Poza tym
  nic pod multi teraz nie budujemy.

## Zostawione budującemu

- Dokładny kształt typów danych poziomu i API silnika.
- Wygląd klocków, paleta, tempo animacji.
- Dokładne kody, układ mebli, treść podpowiedzi.
- Podział pracy na etapy.

## Otwarte, do decyzji właściciela

- **Klimat i łańcuch zagadek „Domu zegarmistrza".** To propozycja autora
  projektu. Akceptacja tego dokumentu oznacza akceptację domu; do tego
  czasu budujący zaczyna od silnika i klocków, a treść domu robi na końcu.
- **Telefon odniesienia.** Na jakim telefonie właściciel będzie testował
  (model). Od tego zależy budżet brył i świateł.
- **Gdzie gra będzie dostępna do testów na telefonie.** Budowanie daje
  zwykłe pliki statyczne; potrzebny jest publiczny adres. Propozycja:
  GitHub Pages z tego repozytorium. Wymaga zgody, bo upublicznia grę pod
  linkiem.
