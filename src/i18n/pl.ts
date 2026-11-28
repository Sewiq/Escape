import type { TextKey } from '../engine/types';

export const pl: Record<TextKey, string> = {
  'level.watchmaker.title': 'Dom zegarmistrza',

  'room.hall': 'Przedpokój',
  'room.study': 'Gabinet',
  'room.workshop': 'Warsztat',

  'item.small-key': 'Mały kluczyk',
  'item.clock-hand': 'Wskazówka zegara',
  'item.gear': 'Zębatka',
  'item.workshop-key': 'Klucz do warsztatu',
  'item.brass-key': 'Mosiężny klucz',

  'hint.coat.1': 'Zacznij od przedpokoju. Przyjrzyj się temu, co wisi przy tylnej ścianie.',
  'hint.coat.2': 'Na wieszaku wisi płaszcz zegarmistrza. W kieszeniach płaszczy często zostają drobiazgi.',
  'hint.coat.3': 'Stuknij płaszcz na wieszaku. W kieszeni czeka mały kluczyk.',

  'hint.dresser.1': 'Mały kluczyk musi coś otwierać. Poszukaj w przedpokoju czegoś z zamkiem.',
  'hint.dresser.2': 'Komoda ma zamkniętą szufladę, a mały kluczyk pasuje do jej zamka.',
  'hint.dresser.3': 'Wybierz mały kluczyk z ekwipunku i stuknij komodę. W szufladzie leży wskazówka zegara.',

  'hint.study-lock.1': 'Drzwi do gabinetu zamyka zamek szyfrowy. Jego symbole znajdziesz też na ścianach przedpokoju.',
  'hint.study-lock.2': 'Każdy obraz ma symbol: księżyc, słońce albo gwiazdę. Policz ptaki na obrazach i ułóż liczby w kolejności symboli z zamka.',
  'hint.study-lock.3': 'Wpisz w zamku kod 352: księżyc – 3 ptaki, słońce – 5 ptaków, gwiazda – 2 ptaki.',

  'hint.bookshelf.1': 'Spójrz pod nogi. Coś na podłodze gabinetu podpowiada pewną kolejność.',
  'hint.bookshelf.2': 'Paski na dywanie mają te same kolory i znaki co książki na regale. Wciśnij książki w kolejności pasków.',
  'hint.bookshelf.3': 'Wciśnij książki na regale po kolei: niebieską (kwadrat), czerwoną (koło), żółtą (romb) i zieloną (trójkąt). Za nimi ukryta jest zębatka.',

  'hint.wall-clock-mount.1': 'Zegar ścienny w gabinecie wygląda na niekompletny. Czegoś mu brakuje.',
  'hint.wall-clock-mount.2': 'Zegarowi ściennemu brakuje wskazówki. Masz ją przy sobie – to ta z komody.',
  'hint.wall-clock-mount.3': 'Wybierz wskazówkę zegara z ekwipunku i stuknij zegar ścienny, żeby ją założyć.',

  'hint.wall-clock-dial.1': 'Zegar ścienny ma już wskazówki, ale pokazuje złą godzinę. Która godzina jest w tym domu ważna?',
  'hint.wall-clock-dial.2': 'Zegar stojący w przedpokoju zatrzymał się na jednej godzinie. Ustaw tę samą godzinę na zegarze ściennym.',
  'hint.wall-clock-dial.3': 'Ustaw zegar ścienny na 4:35, tak jak zegar stojący w przedpokoju. Wypadnie z niego klucz do warsztatu.',

  'hint.door-workshop.1': 'Gabinet ma jeszcze jedne drzwi, a w ekwipunku jest coś, co może je otworzyć.',
  'hint.door-workshop.2': 'Drzwi do warsztatu otwiera klucz, który wypadł z zegara ściennego.',
  'hint.door-workshop.3': 'Wybierz klucz do warsztatu z ekwipunku i stuknij drzwi po prawej stronie gabinetu. Potem stuknij je jeszcze raz, żeby wejść.',

  'hint.machine-gear.1': 'Maszyna w warsztacie stoi bez ruchu. Przyjrzyj się jej mechanizmowi.',
  'hint.machine-gear.2': 'W maszynie brakuje jednej zębatki – tej zza książek w gabinecie.',
  'hint.machine-gear.3': 'Wybierz zębatkę z ekwipunku i stuknij maszynę, żeby ją wstawić.',

  'hint.machine-levers.1': 'Maszyna ma trzy dźwignie. Kolejność ich pociągania jest gdzieś zapisana.',
  'hint.machine-levers.2': 'Plan leżący na biurku w gabinecie pokazuje, w jakiej kolejności pociągnąć dźwignie A, B i C.',
  'hint.machine-levers.3': 'Pociągnij dźwignie maszyny w kolejności: C, A, B. Maszyna wyda mosiężny klucz.',

  'hint.door-exit.1': 'Masz już wszystko, czego potrzebujesz. Wróć tam, gdzie zaczyna się ten dom.',
  'hint.door-exit.2': 'Mosiężny klucz z maszyny pasuje do drzwi wyjściowych w przedpokoju.',
  'hint.door-exit.3': 'Wróć do przedpokoju, wybierz mosiężny klucz z ekwipunku i stuknij drzwi wyjściowe.',

  'ui.start': 'Zacznij grę',
  'ui.continue': 'Kontynuuj',
  'ui.restart': 'Zacznij od nowa',
  'ui.back': 'Wróć',
  'ui.hint': 'Podpowiedź',
  'ui.mute': 'Wycisz dźwięk',
  'ui.unmute': 'Włącz dźwięk',
  'ui.rotate': 'Obróć telefon pionowo, żeby grać dalej.',
  'ui.escaped': 'Udało się! Dom zegarmistrza został za Tobą.',
  'ui.time': 'Czas: {time}',
  'ui.hintsUsed': 'Podpowiedzi: {count}',
  'ui.contextLost': 'Chwila… przywracam obraz.',
  'ui.noWebgl': 'Ta przeglądarka nie wyświetla grafiki 3D (WebGL). Spróbuj w innej przeglądarce lub na innym urządzeniu.',
  'ui.confirm': 'Zacząć od nowa? Obecny postęp przepadnie.',
  'ui.cancel': 'Anuluj',
  'ui.ok': 'Zatwierdź',
  'ui.close': 'Zamknij',
  'ui.playAgain': 'Zagraj ponownie',
  'ui.digitUp': 'Cyfra w górę',
  'ui.digitDown': 'Cyfra w dół',
  'ui.inventory': 'Ekwipunek',
  'ui.unitMin': 'min',
  'ui.unitHour': 'godz.',
  'ui.lookLeft': 'Rozejrzyj się w lewo',
  'ui.lookRight': 'Rozejrzyj się w prawo',
};
