
import { supabase } from './supabase.js';

const $ = id => document.getElementById(id);
let propiedades = [];
let agentes = [];
let contactos = [];
let visitas = [];
let estimaciones = [];
let usuarios = [];
let catalogos = [];

const tablasCatalogo = ['tipos_propiedad', 'operaciones', 'estados_propiedad'];

function escapar(v = '') {
  return String(v).replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;'
  })[c]);
}
function valor(id) { return $(id).value.trim(); }
function numero(id) { return valor(id) === '' ? null : Number(valor(id)); }
function mensaje(id, texto, error = false) {
  $(id).textContent = texto;
  $(id).style.color = error ? '#b42318' : '#247447';
}
function moneda(v) {
  return v == null ? '—' : '$ ' + Number(v).toLocaleString('es-EC', {minimumFractionDigits:2});
}
function fecha(v) {
  return v ? new Date(v).toLocaleDateString('es-EC') : '—';
}
function filaVacia(id, cols, texto = 'No hay registros.') {
  $(id).innerHTML = `<tr><td class="empty" colspan="${cols}">${texto}</td></tr>`;
}
function opciones(id, datos, textoInicial = 'Seleccione', campo = 'nombre') {
  const select = $(id);
  select.innerHTML = `<option value="">${textoInicial}</option>`;
  (datos || []).forEach(item => {
    const op = document.createElement('option');
    op.value = item.id;
    op.textContent = item[campo];
    select.appendChild(op);
  });
}

async function comprobarAcceso() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) {
    location.href = '/login.html';
    return false;
  }

  const user = data.session.user;
  $('correoUsuario').textContent = user.email || 'Usuario';

  const { data: perfil, error: errorPerfil } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('auth_user_id', user.id)
    .maybeSingle();

  if (errorPerfil || !perfil || perfil.rol?.toUpperCase() !== 'ADMINISTRADOR') {
    alert('Tu cuenta no tiene permisos de administrador.');
    await supabase.auth.signOut();
    location.href = '/login.html';
    return false;
  }
  return true;
}

function navegar(pagina) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn[data-page]').forEach(b => b.classList.remove('active'));
  $(`page-${pagina}`).classList.add('active');
  document.querySelector(`[data-page="${pagina}"]`).classList.add('active');
  $('tituloPagina').textContent = document.querySelector(`[data-page="${pagina}"]`).textContent.trim();
  $('sidebar').classList.remove('open');
  cargarModulo(pagina);
}

document.querySelectorAll('.nav-btn[data-page]').forEach(b => {
  b.addEventListener('click', () => navegar(b.dataset.page));
});
$('menuMovil').addEventListener('click', () => $('sidebar').classList.toggle('open'));
$('cerrarSesion').addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.href = '/login.html';
});

async function consultar(tabla, columnas = '*', orden = 'id') {
  const { data, error } = await supabase.from(tabla).select(columnas).order(orden, {ascending:false});
  if (error) throw error;
  return data || [];
}

async function cargarDatosBase() {
  [propiedades, agentes] = await Promise.all([
    consultar('propiedades', `*, tipos_propiedad(nombre), operaciones(nombre), estados_propiedad(nombre), agentes(nombre)`, 'fecha_creacion'),
    consultar('agentes', '*', 'nombre')
  ]);
  opciones('p_tipo', await consultar('tipos_propiedad', '*', 'nombre'));
  opciones('p_operacion', await consultar('operaciones', '*', 'nombre'));
  opciones('p_estado', await consultar('estados_propiedad', '*', 'nombre'));
  opciones('p_agente', agentes, 'Sin asignar');
  opciones('v_propiedad', propiedades, 'Seleccione propiedad', 'titulo');
  opciones('e_propiedad', propiedades, 'Seleccione propiedad', 'titulo');
}

async function cargarDashboard() {
  try {
    const [p, a, c, v] = await Promise.all([
      consultar('propiedades'),
      consultar('agentes'),
      consultar('contactos_interesados'),
      consultar('visitas_propiedad')
    ]);
    $('totalPropiedades').textContent = p.length;
    $('totalAgentes').textContent = a.length;
    $('totalContactos').textContent = c.length;
    $('totalVisitas').textContent = v.length;
    $('estadoConexion').textContent = 'Conexión con Supabase correcta.';
    $('estadoConexion').style.color = '#247447';
    const recientes = [...p].sort((x,y) => new Date(y.fecha_creacion || 0) - new Date(x.fecha_creacion || 0)).slice(0,5);
    $('recientes').innerHTML = recientes.length ? recientes.map(x => `
      <tr><td><strong>${escapar(x.titulo)}</strong></td><td>${escapar(x.ubicacion_geografica || '—')}</td><td>${moneda(x.precio)}</td><td>${x.destacado ? 'Sí' : 'No'}</td></tr>
    `).join('') : '<tr><td colspan="4" class="empty">No hay propiedades.</td></tr>';
  } catch(e) {
    $('estadoConexion').textContent = 'No se pudieron cargar los indicadores: ' + e.message;
    $('estadoConexion').style.color = '#b42318';
  }
}

async function cargarPropiedades() {
  try {
    propiedades = await consultar('propiedades', `*, tipos_propiedad(nombre), operaciones(nombre), estados_propiedad(nombre), agentes(nombre)`, 'fecha_creacion');
    $('tablaPropiedades').innerHTML = propiedades.length ? propiedades.map(p => `
      <tr>
        <td><strong>${escapar(p.titulo)}</strong>${p.destacado ? ' ★' : ''}<br>${escapar(p.ubicacion_geografica || '')}</td>
        <td>${escapar(p.tipos_propiedad?.nombre || '—')}</td>
        <td>${escapar(p.operaciones?.nombre || '—')}</td>
        <td>${moneda(p.precio)}</td>
        <td>${escapar(p.estados_propiedad?.nombre || '—')}</td>
        <td>${escapar(p.agentes?.nombre || '—')}</td>
        <td><button class="btn btn-light btn-sm" data-editar-p="${p.id}">Editar</button></td>
      </tr>`).join('') : '<tr><td colspan="7" class="empty">No hay propiedades.</td></tr>';
  } catch(e) { filaVacia('tablaPropiedades',7,'Error: '+e.message); }
}

async function guardarImagenes(id) {
  const urls = [...new Set(valor('p_imagenes').split(/\r?\n/).map(x => x.trim()).filter(Boolean))];
  const { error: delError } = await supabase.from('imagenes_propiedad').delete().eq('propiedad_id',id);
  if(delError) throw delError;
  if(urls.length) {
    const {error} = await supabase.from('imagenes_propiedad').insert(urls.map(url=>({propiedad_id:id,url})));
    if(error) throw error;
  }
}

$('formPropiedad').addEventListener('submit', async e => {
  e.preventDefault();
  const id = valor('p_id');
  const registro = {
    titulo:valor('p_titulo'),
    tipo_id:numero('p_tipo'),
    operacion_id:numero('p_operacion'),
    precio:numero('p_precio'),
    estado_id:numero('p_estado'),
    metros:numero('p_metros'),
    habitaciones:numero('p_habitaciones'),
    banos:numero('p_banos'),
    agente_id:valor('p_agente') || null,
    ubicacion_geografica:valor('p_ubicacion') || null,
    direccion_detallada:valor('p_direccion') || null,
    descripcion:valor('p_descripcion') || null,
    destacado:$('p_destacado').checked
  };
  try {
    let propiedadId = id;
    if(id) {
      const {error} = await supabase.from('propiedades').update(registro).eq('id',id);
      if(error) throw error;
    } else {
      const {data,error} = await supabase.from('propiedades').insert(registro).select('id').single();
      if(error) throw error;
      propiedadId = data.id;
    }
    await guardarImagenes(propiedadId);
    mensaje('msgPropiedad','Propiedad guardada correctamente.');
    $('formPropiedad').reset(); $('p_id').value='';
    $('tituloFormPropiedad').textContent='Registrar propiedad';
    await cargarDatosBase(); await cargarPropiedades(); await cargarDashboard();
  } catch(e) { mensaje('msgPropiedad',e.message,true); }
});

$('tablaPropiedades').addEventListener('click',async e=>{
  const b=e.target.closest('[data-editar-p]'); if(!b)return;
  const p=propiedades.find(x=>x.id===b.dataset.editarP); if(!p)return;
  const {data:imgs,error}=await supabase.from('imagenes_propiedad').select('url').eq('propiedad_id',p.id).order('id');
  if(error){mensaje('msgPropiedad',error.message,true);return;}
  $('p_id').value=p.id;
  $('p_titulo').value=p.titulo||'';
  $('p_tipo').value=p.tipo_id||'';
  $('p_operacion').value=p.operacion_id||'';
  $('p_precio').value=p.precio??'';
  $('p_estado').value=p.estado_id||'';
  $('p_metros').value=p.metros??'';
  $('p_habitaciones').value=p.habitaciones??'';
  $('p_banos').value=p.banos??'';
  $('p_agente').value=p.agente_id||'';
  $('p_ubicacion').value=p.ubicacion_geografica||'';
  $('p_direccion').value=p.direccion_detallada||'';
  $('p_descripcion').value=p.descripcion||'';
  $('p_destacado').checked=!!p.destacado;
  $('p_imagenes').value=(imgs||[]).map(x=>x.url).join('\n');
  $('tituloFormPropiedad').textContent='Editar propiedad';
  window.scrollTo({top:0,behavior:'smooth'});
});

$('cancelarPropiedad').addEventListener('click',()=>{
  $('formPropiedad').reset();$('p_id').value='';$('tituloFormPropiedad').textContent='Registrar propiedad';
});

async function cargarAgentes() {
  agentes=await consultar('agentes','*','nombre');
  $('tablaAgentes').innerHTML=agentes.length?agentes.map(a=>`
    <tr><td><strong>${escapar(a.nombre)}</strong></td><td>${escapar(a.telefono||'—')}</td><td>${escapar(a.correo||'—')}</td>
    <td><button class="btn btn-light btn-sm" data-editar-a="${a.id}">Editar</button>
    <button class="btn btn-danger btn-sm" data-eliminar-a="${a.id}">Eliminar</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">No hay agentes.</td></tr>';
}
$('formAgente').addEventListener('submit',async e=>{
  e.preventDefault();
  const id=valor('a_id');
  const r={nombre:valor('a_nombre'),telefono:valor('a_telefono')||null,correo:valor('a_correo')||null,foto_url:valor('a_foto')||null};
  try{
    const result=id?await supabase.from('agentes').update(r).eq('id',id):await supabase.from('agentes').insert(r);
    if(result.error)throw result.error;
    mensaje('msgAgente','Agente guardado.');
    $('formAgente').reset();$('a_id').value='';
    await cargarAgentes();await cargarDatosBase();
  }catch(e){mensaje('msgAgente',e.message,true);}
});
$('tablaAgentes').addEventListener('click',async e=>{
  const edit=e.target.closest('[data-editar-a]');
  const del=e.target.closest('[data-eliminar-a]');
  if(edit){
    const a=agentes.find(x=>x.id===edit.dataset.editarA);if(!a)return;
    $('a_id').value=a.id;$('a_nombre').value=a.nombre;$('a_telefono').value=a.telefono||'';
    $('a_correo').value=a.correo||'';$('a_foto').value=a.foto_url||'';
    $('tituloFormAgente').textContent='Editar agente';window.scrollTo({top:0,behavior:'smooth'});
  }
  if(del && confirm('¿Eliminar este agente? Si tiene propiedades asignadas, la base de datos puede impedirlo.')){
    const {error}=await supabase.from('agentes').delete().eq('id',del.dataset.eliminarA);
    if(error)mensaje('msgAgente',error.message,true);else{mensaje('msgAgente','Agente eliminado.');await cargarAgentes();}
  }
});
$('cancelarAgente').addEventListener('click',()=>{$('formAgente').reset();$('a_id').value='';$('tituloFormAgente').textContent='Registrar agente';});

async function cargarContactos(){
  contactos=await consultar('contactos_interesados','*, propiedades(titulo)','fecha');
  $('tablaContactos').innerHTML=contactos.length?contactos.map(c=>`
    <tr><td>${escapar(c.nombre)}</td><td>${escapar(c.telefono||'—')}</td><td>${escapar(c.correo||'—')}</td>
    <td>${escapar(c.propiedades?.titulo||'—')}</td><td>${escapar(c.mensaje||'—')}</td><td>${fecha(c.fecha)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty">No hay contactos.</td></tr>';
}

async function cargarVisitas(){
  visitas=await consultar('visitas_propiedad','*, propiedades(titulo)','fecha_visita');
  $('tablaVisitas').innerHTML=visitas.length?visitas.map(v=>`
    <tr><td>${escapar(v.nombre_cliente||'—')}</td><td>${escapar(v.propiedades?.titulo||'—')}</td>
    <td>${fecha(v.fecha_visita)}</td><td>${escapar(v.telefono||'—')}</td><td>${escapar(v.comentario||'—')}</td>
    <td><button class="btn btn-light btn-sm" data-editar-v="${v.id}">Editar</button>
    <button class="btn btn-danger btn-sm" data-eliminar-v="${v.id}">Eliminar</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">No hay visitas.</td></tr>';
}
$('formVisita').addEventListener('submit',async e=>{
  e.preventDefault();
  const id=valor('v_id');
  const r={propiedad_id:valor('v_propiedad')||null,nombre_cliente:valor('v_nombre')||null,fecha_visita:valor('v_fecha')||null,telefono:valor('v_telefono')||null,comentario:valor('v_comentario')||null};
  try{
    const result=id?await supabase.from('visitas_propiedad').update(r).eq('id',id):await supabase.from('visitas_propiedad').insert(r);
    if(result.error)throw result.error;
    mensaje('msgVisita','Visita guardada.');$('formVisita').reset();$('v_id').value='';
    await cargarVisitas();await cargarDashboard();
  }catch(e){mensaje('msgVisita',e.message,true);}
});
$('tablaVisitas').addEventListener('click',async e=>{
  const edit=e.target.closest('[data-editar-v]'),del=e.target.closest('[data-eliminar-v]');
  if(edit){
    const v=visitas.find(x=>x.id===Number(edit.dataset.editarV));if(!v)return;
    $('v_id').value=v.id;$('v_propiedad').value=v.propiedad_id||'';
    $('v_nombre').value=v.nombre_cliente||'';$('v_fecha').value=v.fecha_visita||'';
    $('v_telefono').value=v.telefono||'';$('v_comentario').value=v.comentario||'';
    window.scrollTo({top:0,behavior:'smooth'});
  }
  if(del && confirm('¿Eliminar esta visita?')){
    const {error}=await supabase.from('visitas_propiedad').delete().eq('id',del.dataset.eliminarV);
    if(error)mensaje('msgVisita',error.message,true);else{mensaje('msgVisita','Visita eliminada.');await cargarVisitas();await cargarDashboard();}
  }
});
$('cancelarVisita').addEventListener('click',()=>{$('formVisita').reset();$('v_id').value='';});

async function cargarEstimaciones(){
  estimaciones=await consultar('estimaciones','*, propiedades(titulo)','fecha');
  $('tablaEstimaciones').innerHTML=estimaciones.length?estimaciones.map(e=>`
    <tr><td>${escapar(e.propiedades?.titulo||'—')}</td><td>${moneda(e.valor_catastro)}</td>
    <td>${moneda(e.valor_estimado)}</td><td>${fecha(e.fecha)}</td>
    <td><button class="btn btn-danger btn-sm" data-eliminar-e="${e.id}">Eliminar</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty">No hay estimaciones.</td></tr>';
}
$('formEstimacion').addEventListener('submit',async e=>{
  e.preventDefault();
  const r={propiedad_id:valor('e_propiedad')||null,valor_catastro:numero('e_catastro'),valor_estimado:numero('e_estimado')};
  try{
    const {error}=await supabase.from('estimaciones').insert(r);
    if(error)throw error;
    mensaje('msgEstimacion','Estimación registrada.');$('formEstimacion').reset();await cargarEstimaciones();
  }catch(e){mensaje('msgEstimacion',e.message,true);}
});
$('tablaEstimaciones').addEventListener('click',async e=>{
  const b=e.target.closest('[data-eliminar-e]');if(!b||!confirm('¿Eliminar esta estimación?'))return;
  const {error}=await supabase.from('estimaciones').delete().eq('id',b.dataset.eliminarE);
  if(error)mensaje('msgEstimacion',error.message,true);else{mensaje('msgEstimacion','Estimación eliminada.');await cargarEstimaciones();}
});

async function cargarUsuarios(){
  usuarios=await consultar('usuarios','*','fecha_creacion');
  $('tablaUsuarios').innerHTML=usuarios.length?usuarios.map(u=>`
    <tr><td>${escapar(u.nombre)}</td><td>${escapar(u.correo)}</td><td>
    <select data-rol="${u.id}">
      ${['ADMINISTRADOR','AGENTE','CONSULTA'].map(r=>`<option ${String(u.rol||'CONSULTA').toUpperCase()===r?'selected':''}>${r}</option>`).join('')}
    </select></td><td>${u.auth_user_id?'Vinculada':'Sin vincular'}</td>
    <td><button class="btn btn-gold btn-sm" data-guardar-rol="${u.id}">Guardar rol</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty">No hay usuarios.</td></tr>';
}
$('tablaUsuarios').addEventListener('click',async e=>{
  const b=e.target.closest('[data-guardar-rol]');if(!b)return;
  const id=b.dataset.guardarRol;
  const rol=$(`select[data-rol="${id}"]`).value;
  if(!confirm(`¿Asignar el rol ${rol}?`))return;
  const {error}=await supabase.from('usuarios').update({rol}).eq('id',id);
  if(error)alert(error.message);else alert('Rol actualizado.');
});

async function cargarCatalogos(){
  const tabla=valor('c_tabla');
  catalogos=await consultar(tabla);
  $('tablaCatalogos').innerHTML=catalogos.length?catalogos.map(c=>`
    <tr><td>${c.id}</td><td>${escapar(c.nombre)}</td><td>${c.activo?'Sí':'No'}</td>
    <td><button class="btn btn-light btn-sm" data-toggle-c="${c.id}" data-activo="${c.activo}">${c.activo?'Desactivar':'Activar'}</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">Sin registros.</td></tr>';
}
$('guardarCatalogo').addEventListener('click',async()=>{
  const tabla=valor('c_tabla'),nombre=valor('c_nombre');
  if(!nombre){mensaje('msgCatalogo','Escribe un nombre.',true);return;}
  const {error}=await supabase.from(tabla).insert({nombre,activo:true});
  if(error)mensaje('msgCatalogo',error.message,true);
  else{$('c_nombre').value='';mensaje('msgCatalogo','Registro agregado.');await cargarCatalogos();await cargarDatosBase();}
});
$('c_tabla').addEventListener('change',cargarCatalogos);
$('tablaCatalogos').addEventListener('click',async e=>{
  const b=e.target.closest('[data-toggle-c]');if(!b)return;
  const activo=b.dataset.activo==='true';
  const {error}=await supabase.from(valor('c_tabla')).update({activo:!activo}).eq('id',b.dataset.toggleC);
  if(error)mensaje('msgCatalogo',error.message,true);else await cargarCatalogos();
});

$('buscarPropiedad').addEventListener('input',e=>{
  const q=e.target.value.toLowerCase();
  const filtradas=propiedades.filter(p=>(p.titulo||'').toLowerCase().includes(q)||(p.ubicacion_geografica||'').toLowerCase().includes(q));
  $('tablaPropiedades').innerHTML=filtradas.map(p=>`<tr><td>${escapar(p.titulo)}</td><td>${escapar(p.tipos_propiedad?.nombre||'—')}</td><td>${escapar(p.operaciones?.nombre||'—')}</td><td>${moneda(p.precio)}</td><td>${escapar(p.estados_propiedad?.nombre||'—')}</td><td>${escapar(p.agentes?.nombre||'—')}</td><td><button class="btn btn-light btn-sm" data-editar-p="${p.id}">Editar</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">Sin resultados.</td></tr>';
});
$('buscarContacto').addEventListener('input',e=>{
  const q=e.target.value.toLowerCase();
  const rows=contactos.filter(c=>(c.nombre||'').toLowerCase().includes(q)||(c.telefono||'').includes(q)||(c.correo||'').toLowerCase().includes(q));
  $('tablaContactos').innerHTML=rows.map(c=>`<tr><td>${escapar(c.nombre)}</td><td>${escapar(c.telefono||'—')}</td><td>${escapar(c.correo||'—')}</td><td>${escapar(c.propiedades?.titulo||'—')}</td><td>${escapar(c.mensaje||'—')}</td><td>${fecha(c.fecha)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Sin resultados.</td></tr>';
});

async function cargarModulo(pagina){
  try{
    if(pagina==='dashboard')await cargarDashboard();
    if(pagina==='propiedades')await cargarPropiedades();
    if(pagina==='agentes')await cargarAgentes();
    if(pagina==='contactos')await cargarContactos();
    if(pagina==='visitas')await cargarVisitas();
    if(pagina==='estimaciones')await cargarEstimaciones();
    if(pagina==='usuarios')await cargarUsuarios();
    if(pagina==='catalogos')await cargarCatalogos();
  }catch(e){console.error('Error cargando módulo:',pagina,e);alert(`Error en ${pagina}: ${e.message}`);}
}

async function iniciar(){
  try{
    if(!await comprobarAcceso())return;
    await cargarDatosBase();
    await cargarDashboard();
  }catch(e){
    console.error(e);
    $('estadoConexion').textContent='Error de conexión: '+e.message;
    $('estadoConexion').style.color='#b42318';
  }
}
iniciar();
