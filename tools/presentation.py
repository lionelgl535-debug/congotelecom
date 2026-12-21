"""Build a standalone local demo and static site archives without server configuration."""
import base64
import mimetypes
import re
import shutil
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parents[1]
assets=root/'assets'
def read(name):
    return (root/name).read_text(encoding='utf8')
def uri(name):
    mime=mimetypes.guess_type(name)[0] or 'application/octet-stream'
    return 'data:'+mime+';base64,'+base64.b64encode((assets/name).read_bytes()).decode()
def script(source):
    return '<script>\n'+source.replace('</script','<\\/script')+'\n</script>\n'

html=read('index.html')
scripts=re.findall(r'<script defer src="([^"?]+)(?:\?[^"]*)?"></script>',html)
html=re.sub(r'<link rel="preload".*?>|<script defer.*?</script>','',html)
html=re.sub(r'<link rel="stylesheet" href="style.css[^"]*">',lambda m:'<style>'+read('style.css')+'</style>',html)
for name in ['speedpay.png','famille.png','famille-bureau.webp','internet-illimite.svg','jakarta.woff2']:
    html=html.replace('assets/'+name,uri(name))
embedded=script(read('assets/pdf-lib.min.js').split('//# sourceMappingURL=')[0])+script('\n'.join(f.read_text() for f in sorted((assets/'cities').glob('*.js'))))
for name in scripts:
    js=read(name)
    if name=='account-config.js':
        js='window.speedConfig={url:"",publishableKey:""};'
    elif name=='app.js':
        js=js.replace("""src="assets/'+(mtn?'mtn.png':'airtel.jpg')+'""","""src="'+(mtn?'"""+uri('mtn.png')+"':'"+uri('airtel.jpg')+"')+'")
        js=re.sub(r'async function receiptLogo\(\)\{.*?\n\}',"""async function receiptLogo(){return $('.brands img').src}""",js,flags=re.S)
        js=re.sub(r'  if\(!window.PDFLib\)\{.*?\n  \}\n','',js,flags=re.S)
    embedded+=script(js)
licenses='\n'.join(p.read_text() for p in sorted(assets.glob('*.txt')))
html=html.replace('</body>',embedded+'<!--\n'+licenses.replace('--','—')+'\n-->\n</body>')
(root.parent/'SpeedPay-Presentation.html').write_text(html,encoding='utf8')
archive=root.parent/'Congo-Telecom.zip'
with ZipFile(archive,'w',ZIP_DEFLATED) as out:
    for name in ['index.html','style.css',*scripts]:
        if not name.startswith('assets/'):out.write(root/name,name)
    for path in assets.rglob('*'):
        if path.is_file():out.write(path,path.relative_to(root))
with ZipFile(archive) as z:assert z.testzip() is None and 'members.js' in z.namelist()
shutil.copyfile(archive,root.parent/'Yano-Congo-Telecom.zip')
