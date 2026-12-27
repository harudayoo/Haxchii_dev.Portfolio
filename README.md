# Harold Daniel Cayan, portfolio

A single page about how I build software with AI agents, and what I've built. It is plain HTML, CSS and JavaScript with no build step.

## What's on the page

- **One particle field, four shapes.** The portrait, the graph, the island and the greeting are the same particles. A small WebGL2 shader moves them from one shape to the next as you scroll, in a single draw call and without a 3D library.
- **A pipeline you can run.** A simulation of [IPTCVD](https://github.com/harudayoo/IPTCVD-Pipeline), my delivery pipeline for coding agents. Send a feature through six gated phases, or try to skip the tests and watch the hooks refuse.
- **A drum of projects.** On larger screens the projects sit on a 3D cylinder that turns as you scroll. Smaller screens get a plain stack.
- **Colour that follows the section.** Each part of the page has its own ground colour, and the particles change with it.
- **A clean view.** The switch at the top right drops the particles, the drum and the colours, and leaves the same words in one column. It has its own address, `?view=clean`, and the page remembers the choice.
- **Light and dark themes.** The page follows your system until you choose.

If a device asks for less motion, the animation stays off. Without WebGL the portrait is a normal image and everything stays readable.

## Files

| Path | What it does |
| --- | --- |
| `index.html` | All the content |
| `style.css` | Colours, type, layout and the drum's 3D |
| `js/field.js` | The WebGL2 particle field |
| `js/pipeline.js` | The pipeline simulation |
| `js/main.js` | Theme, navigation, text motion, drum and cursor |
| `vendor/` | Anime.js 4.5.0 |
| `fonts/` | Anybody and Hanken Grotesk |

## Run it locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Credits

[Anime.js](https://animejs.com) is used under the MIT licence. The Anybody and Hanken Grotesk typefaces are used under the SIL Open Font License. The licence texts are next to the files.

## Contact

[LinkedIn](https://linkedin.com/in/haxchiidev), [GitHub](https://github.com/harudayoo)

## License

This project is open source and available under the MIT License.
