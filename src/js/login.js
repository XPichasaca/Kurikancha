
import { supabase } from './supabase.js';

const formulario = document.getElementById('formLogin');
const correo = document.getElementById('correo');
const password = document.getElementById('password');
const mensaje = document.getElementById('mensaje');
const boton = document.getElementById('btnIngresar');

// Mostrar mensajes
function mostrarMensaje(texto, tipo = 'error') {
  mensaje.textContent = texto;
  mensaje.className = `mensaje ${tipo}`;
}

// Mostrar u ocultar contraseña
document.getElementById('mostrarPassword')
  .addEventListener('click', function () {

    const visible = password.type === 'text';

    password.type = visible ? 'password' : 'text';

    this.classList.toggle('fa-eye', visible);
    this.classList.toggle('fa-eye-slash', !visible);
});

// Iniciar sesión
formulario.addEventListener('submit', async (e) => {

  e.preventDefault();

  const email = correo.value.trim();
  const clave = password.value;

  boton.disabled = true;
  boton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando...';

  mostrarMensaje('Comprobando sus credenciales...', 'exito');

  try {

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: clave
    });

    if (error) {
      throw error;
    }

    if (!data.session) {
      throw new Error('No se pudo establecer la sesión.');
    }

    mostrarMensaje('Inicio de sesión correcto. Accediendo...', 'exito');

    window.location.replace('/admin.html');

  } catch (error) {

    console.error('Error de inicio de sesión:', error);

    let texto = 'No fue posible iniciar sesión. Verifique sus datos.';

    if (error.message?.toLowerCase().includes('email not confirmed')) {
      texto = 'Su correo electrónico todavía no ha sido confirmado.';
    }

    if (
      error.message?.toLowerCase().includes('invalid login credentials')
    ) {
      texto = 'Correo electrónico o contraseña incorrectos.';
    }

    mostrarMensaje(texto, 'error');

    boton.disabled = false;
    boton.innerHTML = '<i class="fas fa-right-to-bracket"></i> INGRESAR AL SISTEMA';

  }

});

// Recuperar contraseña
document.getElementById('recuperar')
  .addEventListener('click', async (e) => {

    e.preventDefault();

    const email = correo.value.trim();

    if (!email) {
      mostrarMensaje('Primero escriba su correo electrónico.');
      correo.focus();
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/login.html'
    });

    if (error) {
      mostrarMensaje('No se pudo enviar el correo de recuperación.');
      console.error(error);
      return;
    }

    mostrarMensaje('Revise su correo electrónico para recuperar su contraseña.', 'exito');

});
