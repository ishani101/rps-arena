# RPS Arena – Rock Paper Scissors (HTML, CSS, JavaScript)

npm ની જરૂર નથી. `index.html` ને browser માં ખોલો (double-click, અથવા PowerShell માં `start index.html`).

## Features
- **Player profile**: તમારું **નામ** અને નાનો **photo** ઉમેરો (scoreboard માં ડાબી બાજુના avatar પર click કરો). પહેલી વાર game ખોલો ત્યારે આપોઆપ પૂછે છે.
  - નામ scoreboard, હાથ નીચે અને messages માં દેખાય: "Isha wins! Paper covers rock"
  - Match જીતો ત્યારે popup માં તમારો photo 👑 સાથે અને "Isha wins the match!"
  - Photo ને 160×160 સુધી નાનો કરીને આ browser માં (localStorage) save કરાય છે, ક્યાંય upload થતો નથી
- **Player vs Computer**: Rock ✊, Paper ✋, Scissors ✌️ (click અથવા `R` `P` `S` / `1` `2` `3`)
- "Rock… Paper… Scissors… Shoot!" countdown, હાથ હલે છે, પછી reveal; જીતનારો હાથ ઉછળે, હારનારો ઝાંખો થાય
- **Score**: You vs CPU, round number, 🔥 win streak, છેલ્લા 10 rounds ની history
- **Match**: First to 3, First to 5 અથવા Endless. Match પૂરી થાય ત્યારે result popup અને confetti
- **Restart** button (અને popup માં "Play again" / `Enter`)
- **Computer level**:
  - 😊 Easy – random
  - 🧠 Smart – તમે સામાન્ય રીતે પછી કયો move રમો છો એ શીખીને એને હરાવવાનો પ્રયત્ન કરે (25% random)
- Sound effects (mute button), all-time won / lost stats (localStorage)

## Game logic
```js
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
result = you === cpu ? 'draw' : BEATS[you] === cpu ? 'win' : 'lose';
```
Computer નો move તમારી પસંદગી પહેલાંના rounds પરથી જ નક્કી થાય છે, એટલે એ ક્યારેય "ચીટિંગ" કરતો નથી.
