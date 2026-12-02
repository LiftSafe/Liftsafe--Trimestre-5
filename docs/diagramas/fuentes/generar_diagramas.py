from xml.sax.saxutils import escape as E
F="Inter, DejaVu Sans, sans-serif"
INK="#0F172A"; Q="#475569"; BR="#CBD5E1"
ST={"blue":("#EFF6FF","#2563EB"),"green":("#ECFDF5","#059669"),"orange":("#FFF7ED","#EA580C"),"purple":("#F5F3FF","#7C3AED"),"gray":("#FFFFFF","#94A3B8"),"group":("#F8FAFC","#CBD5E1")}
def svg(w,h,body,title,subtitle=None):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" font-family="{F}">'
    s+=f'<rect width="{w}" height="{h}" fill="#FFFFFF"/>'
    s+='<defs>'+''.join(f'<marker id="a{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>' for k,c in [("g","#64748B"),("b","#2563EB")])+'</defs>'
    s+=f'<text x="32" y="40" font-size="22" font-weight="700" fill="{INK}">{E(title)}</text>'
    if subtitle: s+=f'<text x="32" y="64" font-size="14" fill="{Q}">{E(subtitle)}</text>'
    return s+body+'</svg>'
def box(x,y,w,h,name,lines=(),style="gray",num=None,bold=True,size=15):
    f,b=ST[style]
    s=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{f}" stroke="{b}" stroke-width="{2 if style!="gray" else 1.4}"/>'
    tx=x+16
    if num is not None:
        s+=f'<circle cx="{x+22}" cy="{y+24}" r="12" fill="{b}"/><text x="{x+22}" y="{y+29}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">{num}</text>'
        tx=x+42
    s+=f'<text x="{tx}" y="{y+30}" font-size="{size}" font-weight="{700 if bold else 400}" fill="{INK}">{E(name)}</text>'
    for i,l in enumerate(lines):
        s+=f'<text x="{x+16}" y="{y+54+i*19}" font-size="13" fill="{Q}">{E(l)}</text>'
    return s
def cyl(x,y,w,h,name,lines,style="green"):
    f,b=ST[style]; ry=10
    s=f'<path d="M{x} {y+ry} A{w/2} {ry} 0 0 1 {x+w} {y+ry} V{y+h-ry} A{w/2} {ry} 0 0 1 {x} {y+h-ry} Z" fill="{f}" stroke="{b}" stroke-width="2"/>'
    s+=f'<path d="M{x} {y+ry} A{w/2} {ry} 0 0 0 {x+w} {y+ry}" fill="none" stroke="{b}" stroke-width="2"/>'
    s+=f'<text x="{x+w/2}" y="{y+ry+30}" font-size="15" font-weight="700" fill="{INK}" text-anchor="middle">{E(name)}</text>'
    for i,l in enumerate(lines):
        s+=f'<text x="{x+w/2}" y="{y+ry+52+i*18}" font-size="13" fill="{Q}" text-anchor="middle">{E(l)}</text>'
    return s
def arrow(pts,label=None,lx=None,ly=None,color="g",dash=False,anchor="middle"):
    c={"g":"#64748B","b":"#2563EB"}[color]
    d="M"+" L".join(f"{a} {b}" for a,b in pts)
    s=f'<path d="{d}" fill="none" stroke="{c}" stroke-width="1.8" marker-end="url(#a{color})"{" stroke-dasharray=\"6 4\"" if dash else ""}/>'
    if label:
        s+=f'<text x="{lx}" y="{ly}" font-size="12.5" fill="{Q}" text-anchor="{anchor}" font-style="italic">{E(label)}</text>'
    return s
def group(x,y,w,h,label,style="group"):
    f,b=ST[style]
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{f}" stroke="{b}" stroke-width="1.4" stroke-dasharray="5 4"/><text x="{x+16}" y="{y+26}" font-size="13" font-weight="700" fill="{Q}" letter-spacing="0.5">{E(label.upper())}</text>'

# ---------- 1. Arquitectura
b=""
b+=group(32,90,210,330,"Usuarios")
for i,(n,l) in enumerate([("Admin y Dir. Técnico","también Coordinador"),("Inspector","en campo, con tablet"),("Asesor","registra clientes"),("Cliente","pide y firma")]):
    b+=box(48,124+i*72,178,60,n,[l],"gray",size=14)
b+=group(282,90,230,330,"Frontend web")
b+=box(298,124,198,118,"React 19 + Vite",["MUI 9 · pantallas por rol","RoleRoute protege rutas","Puerto 5173"],"blue")
b+=box(298,258,198,100,"services/ + apiClient.js",["Arma el JSON y agrega","el token JWT"],"blue",size=14)
b+=group(552,90,250,330,"Backend 1 · FastAPI")
b+=box(568,124,218,82,"routes/ (19 rutas)",["auth, usuarios, inspecciones…"],"blue",size=14)
b+=box(568,218,218,100,"utils/ + controllers/",["JWT + roles · AES-256","auditoría · informe PDF"],"blue",size=14)
b+=box(568,330,218,74,"models/ (SQLAlchemy)",["17 tablas como clases"],"blue",size=14)
b+=box(842,112,180,62,"Gmail SMTP",["informe y c\u00f3digos"],"orange",size=14)
b+=box(842,190,180,62,"Disco del servidor",["fotos y PDF"],"orange",size=14)
b+=cyl(842,284,180,120,"MariaDB",["liftsafe_db","XAMPP \u00b7 3306"])
b+=arrow([(242,255),(280,255)])
b+=arrow([(496,308),(530,308),(530,165),(566,165)],"HTTPS \u00b7 JSON + JWT",532,84,"b")
b+=arrow([(677,206),(677,216)]); b+=arrow([(677,318),(677,328)])
b+=arrow([(786,367),(840,367)],"SQL",813,358)
b+=arrow([(786,240),(840,240)])
b+=arrow([(786,228),(812,228),(812,143),(840,143)])
# bottom row
b+=group(32,450,990,150,"Integración con otros sistemas · 4.º backend")
b+=box(48,490,230,90,"Sistemas externos",["App móvil, sensores IoT,","terceros (solo lectura)"],"orange")
b+=box(382,490,290,90,"api-t6 · Express + TypeScript",["Prisma · Zod · JWT","roles ADMIN e INTEGRADOR · 3100"],"purple",size=14)
b+=cyl(782,484,220,104,"PostgreSQL",["liftsafe_t6 · puerto 5433"],"purple")
b+=arrow([(278,535),(380,535)],"Bearer JWT",329,526)
b+=arrow([(672,535),(780,535)],"Prisma",726,526)
open("/tmp/inst/arquitectura.svg","w").write(svg(1054,630,b,"Arquitectura de LiftSafe","Dos backends separados, cada uno con su propia base de datos"))

# ---------- 2. Viaje del JSON
b=""
xf,wf,xb,wb,xd,wd,h=32,300,372,320,732,290,96
ys=[120,240,360,480,600]
b+=f'<text x="{xf}" y="104" font-size="13" font-weight="700" fill="{Q}">FRONTEND · REACT (NAVEGADOR)</text>'
b+=f'<text x="{xb}" y="104" font-size="13" font-weight="700" fill="{Q}">BACKEND · FASTAPI (PUERTO 8000)</text>'
b+=f'<text x="{xd}" y="104" font-size="13" font-weight="700" fill="{Q}">BASE DE DATOS</text>'
F_=[("pages/Solicitudes.jsx",["El formulario arma el objeto","y lo valida (handleSubmit)"]),("services/solicitudService.js",["crear(payload) llama a","apiPost('/solicitudes/')"]),("services/apiClient.js",["JSON.stringify + token JWT","fetch POST al backend"])]
for i,(n,l) in enumerate(F_): b+=box(xf,ys[i],wf,h,n,l,"blue",num=i+1,size=14)
b+=box(xf,ys[3],wf,h,"apiClient.js (vuelta)",["201: cierra y recarga la lista","Error: muestra el detail"],"blue",num=10,size=14)
B_=[("app/main.py",["Recibe la petición, revisa CORS","y la pasa al router"]),("utils/auth_deps.py",["Abre el token: rol y user_id","Sin token o falso: 401"]),("schemas/schemas.py",["SolicitudCreate revisa los campos","Falta uno o tipo malo: 422"]),("routes/solicitudes.py",["Solo Cliente, su ascensor, fecha","no pasada · crea y notifica"]),("models.py + database.py",["SQLAlchemy lo convierte en SQL","INSERT y commit"])]
for i,(n,l) in enumerate(B_): b+=box(xb,ys[i],wb,h,n,l,"orange" if i==3 else "gray",num=i+4,size=14)
b+=cyl(xd,ys[4]-6,wd,h+12,"MariaDB · liftsafe_db",["tablas solicitud y notificacion","XAMPP · puerto 3306"])
b+=f'<text x="{xd-40}" y="{ys[4]-20}" font-size="15" font-weight="700" fill="#059669" text-anchor="middle"></text>'
for i in range(2): b+=arrow([(xf+wf/2,ys[i]+h),(xf+wf/2,ys[i+1]-2)])
for i in range(4): b+=arrow([(xb+wb/2,ys[i]+h),(xb+wb/2,ys[i+1]-2)])
b+=arrow([(xf+wf,ys[2]+48),(352,ys[2]+48),(352,ys[0]+48),(xb-2,ys[0]+48)],color="b")
b+=arrow([(xb+wb,ys[4]+48),(xd-2,ys[4]+48)])
b+=arrow([(xb,ys[3]+48),(xf+wf+2,ys[3]+48)],dash=True,color="b")
b+=f'<rect x="{xd}" y="{ys[0]}" width="{wd}" height="112" rx="10" fill="#F8FAFC" stroke="{BR}"/>'
for i,(t,c,w) in enumerate([("Ida",INK,700),("POST /solicitudes/ con el JSON",Q,400),("y el token en Authorization:",Q,400),("Bearer eyJhbGciOi…",Q,400)]):
    b+=f'<text x="{xd+16}" y="{ys[0]+30+i*22}" font-size="{15 if i==0 else 13}" font-weight="{w}" fill="{c}">{E(t)}</text>'
b+=f'<rect x="{xd}" y="{ys[2]+30}" width="{wd}" height="144" rx="10" fill="#F8FAFC" stroke="{BR}"/>'
for i,(t,c,w) in enumerate([("Vuelta (flecha punteada)",INK,700),("201 con la solicitud creada,",Q,400),("o un error con su detail:",Q,400),("401 token · 403 permiso · 404",Q,400),("400 fecha · 422 datos",Q,400)]):
    b+=f'<text x="{xd+16}" y="{ys[2]+60+i*22}" font-size="{15 if i==0 else 13}" font-weight="{w}" fill="{c}">{E(t)}</text>'
open("/tmp/inst/viaje_json.svg","w").write(svg(1054,730,b,"El viaje del JSON al crear una solicitud","Del formulario a la base de datos y de vuelta, en 10 pasos"))

# ---------- 3. Cobertura de pruebas
b=""
c0,cw,step=262,180,190
cx=lambda i:c0+i*step
for i,(n,l) in enumerate([("Página (React)","pages/*.jsx"),("Servicios","services/*.js"),("Backend","rutas y reglas"),("Base de datos","MariaDB / MySQL")]):
    b+=f'<rect x="{cx(i)}" y="92" width="{cw}" height="64" rx="10" fill="#F8FAFC" stroke="{BR}" stroke-width="1.4"/>'
    b+=f'<text x="{cx(i)+cw/2}" y="120" font-size="15" font-weight="700" fill="{INK}" text-anchor="middle">{E(n)}</text><text x="{cx(i)+cw/2}" y="142" font-size="13" fill="{Q}" text-anchor="middle">{E(l)}</text>'
for i in range(1,4): b+=f'<line x1="{cx(i)-5}" x2="{cx(i)-5}" y1="170" y2="520" stroke="#E2E8F0"/>'
rows=[("Unitarias frontend","Vitest + Testing Library","593 pruebas",(0,1),(2,3),"backend fingido"),("Contrato y MSW","Vitest + MSW","dentro de las 593",(1,1),(2,2),"JSON guardado"),("Backend","pytest + TestClient","419 pruebas",(2,2),(3,3),"base en memoria"),("Integración","pytest + MySQL en Docker","semana 6",(2,3),None,None),("E2E y mutantes","Playwright + Chrome","128 corridas · 4 mutantes",(0,3),None,None)]
for k,(n,t,res,r,f,fl) in enumerate(rows):
    y=210+k*66
    b+=f'<text x="32" y="{y-6}" font-size="15" font-weight="700" fill="{INK}">{E(n)}</text><text x="32" y="{y+13}" font-size="13" fill="{Q}">{E(t)}</text><text x="32" y="{y+31}" font-size="12" fill="#2563EB" font-weight="600">{E(res)}</text>'
    a,z=r; b+=f'<rect x="{cx(a)}" y="{y-16}" width="{cx(z)+cw-cx(a)}" height="32" rx="8" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.6"/>'
    if f:
        a,z=f; b+=f'<rect x="{cx(a)}" y="{y-16}" width="{cx(z)+cw-cx(a)}" height="32" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.4" stroke-dasharray="6 4"/><text x="{(cx(a)+cx(z)+cw)/2}" y="{y+5}" font-size="13" fill="{Q}" text-anchor="middle" font-style="italic">{E(fl)}</text>'
b+=f'<rect x="262" y="552" width="36" height="18" rx="5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.6"/><text x="308" y="566" font-size="13" fill="{Q}">parte real que se ejecuta</text>'
b+=f'<rect x="560" y="552" width="36" height="18" rx="5" fill="#fff" stroke="#94A3B8" stroke-dasharray="6 4"/><text x="606" y="566" font-size="13" fill="{Q}">parte simulada para aislar la prueba</text>'
open("/tmp/inst/cobertura_pruebas.svg","w").write(svg(1054,600,b,"Qué parte del viaje revisa cada prueba","Solo la prueba E2E recorre el sistema completo de punta a punta"))
