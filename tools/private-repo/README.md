# Prywatne projekty portfolio

To repozytorium MUSI mieć widoczność **Private**. Publikuj wyłącznie branch **v2**. Nie przechowuj tutaj haseł odbiorców, hasła właściciela ani tokenów. Nie dodawaj płatnych minut Actions.

## Codzienna edycja

1. W GitHub Desktop wybierz `portfolio-private` i branch `v2`, kliknij Fetch/Pull.
2. Otwórz `projects/nazwa-projektu/project.json` w edytorze tekstu. Plik ma osobno `card` (karta na liście), `case` (treść projektu), `img` (odwołania do grafik) i opcjonalnie `media` (podpisy i rozmiary).
3. Zmień tekst lub podmień plik w folderze `images` danego projektu. Nie zmieniaj nazw technicznych `slug` i kluczy grafik bez potrzeby. Miniaturę wskazuje `card.thumb`, duży nagłówek `case.hero`; mogą używać tej samej grafiki. Przy przejściu z tekstowej okładki usuń `card.cover` i `card.coverLabel`, ustaw `card.thumb`.
4. W GitHub Desktop zapisz commit, a potem kliknij Push origin. Każdy push do v2 aktualizuje prywatne projekty.
5. Na GitHubie w zakładce Actions sprawdź zielone zakończenie „Publish private portfolio”. Odśwież portfolio i odblokuj All projects dotychczasowym hasłem.

Grafiki PNG/JPG/WebP do 3 MB są przesyłane bajt w bajt, bez zmiany jakości. Tekst i struktura wszystkich projektów po odłączeniu grafik mają limit 2 MB. Przykładowych projektów nie dodajemy do portfolio.

## Ważne

Git jest źródłem treści. Zmiana w panelu właściciela może zostać zastąpiona kolejnym pushem — po uruchomieniu tej synchronizacji edytuj projekty w repozytorium. Panel nadal zarządza hasłami niezależnie. Usunięcie folderu nie usuwa opublikowanego projektu (ochrona przed przypadkowym usunięciem); usuwanie projektów wymaga osobnej operacji. Nie publikuj prywatnego repozytorium jako GitHub Pages ani publicznego folderu Netlify.

Pierwsza synchronizacja może trwać dłużej: przesyła wszystkie grafiki. Nie wymaga uruchomionego komputera po zakończeniu push. Błąd publikacji pozostawia poprzednią treść. Przerwane wgrywanie może pozostawić niepodpięte grafiki w magazynie. Nie włączamy płatnych usług: Actions korzysta z limitu Twojego planu GitHub; po wyczerpaniu bez płatnego budżetu synchronizacja nie zadziała. Netlify nadal korzysta z limitu istniejącego planu.

## Kolejność listy

Plik `order.json` określa kolejność w odblokowanym All projects, łącznie z publicznymi projektami. Lista `first` ustawia początek, `last` rezerwuje koniec. Pozostałe i nowe projekty trafiają pomiędzy te listy. Wpisuj istniejące nazwy techniczne projektów (`slug`), bez powtórzeń. Brak tego pliku zachowuje wcześniej opublikowaną kolejność. Strona główna zachowuje swoją niezależną kolejność.

## Interaktywne prototypy

Pole `prototypes` w `project.json` mapuje nazwę prototypu na lokalny plik `.html.gz`. W `case.blocks` blok `t: "prototype"` odwołuje się do tej nazwy przez `v`, z tytułem i instrukcją. Jeśli w repozytorium jest `prototypes/<nazwa>/package.json`, GitHub Actions automatycznie wykona `npm ci --ignore-scripts` i `npm run build`, aby utworzyć `dist/index.html.gz`. Nie dodawaj `node_modules` ani `dist` do Git.

Prototyp jest prywatną, samodzielną demonstracją: osadzone obrazy/fonty, bez zewnętrznych połączeń i wysyłania formularzy. Limit 3 MB gzip / 8 MB HTML. Eksport z panelu zawiera wersję uruchamialną, a nie oryginalne źródła — zachowaj je w Git do dalszej edycji.
