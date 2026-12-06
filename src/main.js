
import { supabase } from './js/supabase.js';

/* ELEMENTOS */
const estado = document.querySelector('#estado-propiedades');
const lista = document.querySelector('#lista-propiedades');
const tipoBusqueda = document.querySelector('#tipo-busqueda');
const operacionBusqueda = document.querySelector('#operacion-busqueda');
const formularioBusqueda = document.querySelector('#form-busqueda');

const anio = document.querySelector('#anio');

if (anio) {
  anio.textContent = new Date().getFullYear();
}

/* ESCAPAR HTML */
function escaparHTML(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, caracter => {
    const entidades = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };

    return entidades[caracter];
  });
}

/* FORMATO DE PRECIO */
function formatoPrecio(precio) {
  if (precio === null || precio === undefined || precio === '') {
    return 'Consultar precio';
  }

  const numero = Number(precio);

  if (!Number.isFinite(numero)) {
    return 'Consultar precio';
  }

  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2
  }).format(numero);
}

/* CARRUSEL */
function iniciarCarrusel() {
  const slides = [...document.querySelectorAll('.slide')];
  const puntos = [...document.querySelectorAll('.carousel-dot')];
  const anterior = document.querySelector('#anterior');
  const siguiente = document.querySelector('#siguiente');

  if (!slides.length) {
    console.error('No se encontraron las diapositivas del carrusel.');
    return;
  }

  let actual = 0;
  let temporizador;

  function mostrar(indice) {
    actual = (indice + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      slide.classList.toggle('active', i === actual);
    });

    puntos.forEach((punto, i) => {
      punto.classList.toggle('active', i === actual);
    });
  }

  function reiniciar() {
    clearInterval(temporizador);
    temporizador = setInterval(() => {
      mostrar(actual + 1);
    }, 4000);
  }

  anterior?.addEventListener('click', () => {
    mostrar(actual - 1);
    reiniciar();
  });

  siguiente?.addEventListener('click', () => {
    mostrar(actual + 1);
    reiniciar();
  });

  puntos.forEach((punto, indice) => {
    punto.addEventListener('click', () => {
      mostrar(indice);
      reiniciar();
    });
  });

  mostrar(0);
  reiniciar();
}

/* CARGAR TIPOS */
async function cargarTipos() {
  if (!tipoBusqueda) return;

  try {
    const { data, error } = await supabase
      .from('tipos_propiedad')
      .select('id, nombre')
      .order('nombre');

    if (error) throw error;

    tipoBusqueda.innerHTML = `
      <option value="">Todos los tipos</option>
      ${(data || []).map(tipo => `
        <option value="${escaparHTML(tipo.id)}">
          ${escaparHTML(tipo.nombre)}
        </option>
      `).join('')}
    `;

  } catch (error) {
    console.error('Error al cargar tipos:', error);
  }
}

/* CARGAR OPERACIONES */
async function cargarOperaciones() {
  if (!operacionBusqueda) return;

  try {
    const { data, error } = await supabase
      .from('operaciones')
      .select('id, nombre')
      .order('nombre');

    if (error) throw error;

    operacionBusqueda.innerHTML = `
      <option value="">Todas las operaciones</option>
      ${(data || []).map(operacion => `
        <option value="${escaparHTML(operacion.id)}">
          ${escaparHTML(operacion.nombre)}
        </option>
      `).join('')}
    `;

  } catch (error) {
    console.error('Error al cargar operaciones:', error);
  }
}

/* MOSTRAR PROPIEDADES */
function mostrarPropiedades(propiedades) {
  if (!lista) return;

  if (!propiedades || propiedades.length === 0) {
    lista.innerHTML = `
      <div class="empty-state">
        <h3>No hay propiedades destacadas</h3>
        <p>Próximamente publicaremos nuevas oportunidades inmobiliarias.</p>
      </div>
    `;
    return;
  }

  lista.innerHTML = propiedades.map(propiedad => {
    const titulo = escaparHTML(propiedad.titulo);
    const descripcion = escaparHTML(propiedad.descripcion || 'Consulta más información.');
    const direccion = escaparHTML(propiedad.direccion_detallada || 'Ubicación por consultar');

    const tipo = escaparHTML(
      propiedad.tipos_propiedad?.nombre || 'Propiedad'
    );

    const operacion = escaparHTML(
      propiedad.operaciones?.nombre || ''
    );

    return `
      <article class="property-card">

        <img
          class="property-image"
          src="/img/Emblema1.png"
          alt="${titulo}"
        >

        <div class="property-info">
          <p>${tipo}${operacion ? ' · ' + operacion : ''}</p>
          <h3>${titulo}</h3>
          <p>${descripcion}</p>
          <p>📍 ${direccion}</p>

          <div class="property-price">
            ${formatoPrecio(propiedad.precio)}
          </div>

          <a
            class="property-link"
            href="detalle.html?id=${encodeURIComponent(propiedad.id)}"
          >
            Ver detalles →
          </a>
        </div>

      </article>
    `;
  }).join('');
}

/* CONSULTAR PROPIEDADES */
async function cargarPropiedades() {
  if (!estado || !lista) return;

  estado.textContent = 'Cargando propiedades...';
  estado.style.display = 'block';
  lista.innerHTML = '';

  try {
    const { data, error } = await supabase
      .from('propiedades')
      .select(`
        id,
        titulo,
        descripcion,
        precio,
        direccion_detallada,
        destacado,
        fecha_creacion,
        tipos_propiedad(nombre),
        operaciones(nombre)
      `)
      .eq('destacado', true)
      .order('fecha_creacion', { ascending: false })
      .limit(3);

    if (error) throw error;

    estado.style.display = 'none';
    mostrarPropiedades(data);

  } catch (error) {
    console.error('Error al consultar propiedades:', error);
    estado.textContent = 'No fue posible cargar las propiedades desde Supabase.';
    estado.style.display = 'block';
  }
}

/* BUSCADOR */
if (formularioBusqueda) {
  formularioBusqueda.addEventListener('submit', event => {
    event.preventDefault();

    const parametros = new URLSearchParams();

    if (tipoBusqueda?.value) {
      parametros.set('tipo', tipoBusqueda.value);
    }

    if (operacionBusqueda?.value) {
      parametros.set('operacion', operacionBusqueda.value);
    }

    window.location.href = `propiedades.html?${parametros.toString()}`;
  });
}

/* INICIAR */
async function iniciarPagina() {
  iniciarCarrusel();

  await Promise.all([
    cargarTipos(),
    cargarOperaciones(),
    cargarPropiedades()
  ]);
}

iniciarPagina();
