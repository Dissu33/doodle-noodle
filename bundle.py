from pathlib import Path
import base64
folder=Path(__file__).parent/'dist'
def data(name,mime):
    return 'data:'+mime+';base64,'+base64.b64encode((folder/name).read_bytes()).decode()
css=(folder/'style.css').read_text()
for name,mime in [('pond.webp','image/webp'),('nunito.ttf','font/ttf'),('caveat.ttf','font/ttf')]:
    css=css.replace('url('+name+')','url('+data(name,mime)+')')
html=(folder/'index.html').read_text().replace('<link rel="stylesheet" href="party.css">\n','').replace('<script src="party.js"></script>\n','').replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
js=(folder/'game.js').read_text().replace("if(heading==='How to play'&&location.protocol!=='file:')","if(false)")
html=html.replace('<script src="game.js"></script>','<script>'+js+'</script>').replace("frog.svg",data('frog.svg','image/svg+xml'))
for name in ['nunito','caveat']:
    html+='\n<!-- '+(folder/(name+'-license.txt')).read_text().replace('--','- -')+' -->'
assert not any(s in html for s in ['src="game.js"','href="style.css"','url(pond.webp)','frog.svg'])
(folder/'Doodle-Pond.html').write_text(html)
