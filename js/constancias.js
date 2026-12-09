/**
 * ============================================================================
 * COPACI Granjas Guadalupe - Módulo de Constancias (Conectado a XAMPP / MySQL)
 * ============================================================================
 * Gestiona la creación, consulta, actualización y vista previa de constancias
 * de residencia usando los endpoints PHP en /api/.
 */

(function (window) {
  'use strict';

  // Mapa de estilos e iconos según el estatus del trámite (evita repetir if/else)
  const estilos_estatus = {
    'Atendido':    { clase: 'badge-atendido', icono: 'fa-circle-check' },
    'En proceso':  { clase: 'badge-proceso',  icono: 'fa-arrows-rotate' },
    'En revisión': { clase: 'badge-proceso',  icono: 'fa-arrows-rotate' },
    'Rechazado':   { clase: 'badge-rechazado', icono: 'fa-circle-xmark' },
    'Pendiente':   { clase: 'badge-pendiente', icono: 'fa-clock' }
  };

  /**
   * Realiza peticiones JSON a los endpoints PHP y valida la respuesta.
   */
  async function peticion_api(ruta, opciones = {}) {
    const res = await fetch(ruta, opciones);
    if (!res.ok) {
      throw new Error('Error de comunicación con el servidor (' + res.status + ').');
    }
    return res.json();
  }

  const constancias = {
    /**
     * Genera un folio de respaldo con el año en curso.
     */
    generarFolio: function () {
      const anio = new Date().getFullYear();
      const num = String(Math.floor(1000 + Math.random() * 9000));
      return `CR-${anio}-${num}`;
    },

    /**
     * Envía y guarda una nueva solicitud de constancia en MySQL vía PHP.
     */
    crearSolicitud: async function (datos, usuario) {
      if (!usuario) {
        throw new Error('Debes iniciar sesión como vecino para solicitar una constancia.');
      }

      // Extraer y validar campos obligatorios
      const nombre = (datos.nombre || '').trim();
      const direccion = (datos.direccion || '').trim();
      const telefono = (datos.telefono || '').trim();
      const motivo = (datos.motivo || '').trim();
      const tiempo = (datos.tiempoResidencia || '').trim();

      if (!nombre) throw new Error('El nombre del solicitante es obligatorio.');
      if (!direccion) throw new Error('La dirección en Granjas Guadalupe es obligatoria.');
      if (!motivo) throw new Error('Por favor especifica el motivo o trámite.');

      try {
        const res = await peticion_api('api/guar_cons.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre: nombre,
            direccion: direccion,
            telefono: telefono,
            motivo: motivo,
            tiempoResidencia: tiempo,
            correo: usuario.correo || '',
            nombre_usuario: usuario.nombre || nombre
          })
        });

        if (!res.exito) {
          throw new Error(res.mensaje || 'Error al guardar en el servidor.');
        }

        // Construir objeto de constancia para mostrar el comprobante inmediato
        const nueva = {
          folio: res.folio,
          tipo: 'Constancia de Residencia',
          usuarioId: res.uid || usuario.id,
          ciudadanoNombre: nombre,
          ciudadanoCorreo: usuario.correo || '',
          direccion: direccion,
          telefono: telefono || 'No proporcionado',
          motivo: motivo,
          tiempoResidencia: tiempo || 'No especificado',
          fechaSolicitud: new Date().toISOString(),
          fechaFormateada: new Date().toLocaleDateString('es-MX', {
            year: 'numeric', month: 'long', day: 'numeric'
          }),
          estatus: 'Pendiente',
          observacionesAdmin: 'Solicitud recibida en espera de revisión de comprobante.'
        };

        // Notificar al resto de la aplicación que hay una nueva constancia
        window.dispatchEvent(new CustomEvent('copaci_data_updated', {
          detail: { tipo: 'constancia', item: nueva }
        }));

        return nueva;
      } catch (err) {
        console.error('Error en crearSolicitud:', err);
        throw new Error(err.message || 'No se pudo conectar con el servidor. Verifica que XAMPP esté encendido.');
      }
    },

    /**
     * Obtiene las constancias desde MySQL (todas para admin o filtradas por usuario).
     */
    obtenerPorUsuario: async function (uid, correo) {
      try {
        const res = await peticion_api('api/ob_cons.php');
        if (!res.exito || !Array.isArray(res.datos)) return [];

        if (!uid && !correo) {
          return res.datos;
        }

        const correo_norm = correo ? correo.trim().toLowerCase() : '';
        return res.datos.filter(item => {
          const coincide_id = uid && (item.usuario_id == uid || item.usuarioId == uid);
          const coincide_correo = correo_norm && item.ciudadanoCorreo && item.ciudadanoCorreo.toLowerCase() === correo_norm;
          return coincide_id || coincide_correo;
        });
      } catch (err) {
        console.error('Error al obtener constancias:', err);
        return [];
      }
    },

    /**
     * Busca una constancia específica por su folio en MySQL.
     */
    obtenerPorFolio: async function (folio) {
      if (!folio || typeof folio !== 'string') return null;

      try {
        const res = await peticion_api('api/ob_cons.php');
        if (!res.exito || !Array.isArray(res.datos)) return null;

        const buscado = folio.trim().toUpperCase();
        return res.datos.find(item => item.folio && item.folio.toUpperCase() === buscado) || null;
      } catch (err) {
        console.error('Error al buscar folio:', err);
        return null;
      }
    },

    /**
     * Actualiza el estatus y observaciones de una constancia en MySQL.
     */
    actualizarEstatus: async function (folio, estatus, observaciones) {
      const res = await peticion_api('api/ac_est.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folio: folio,
          estatus: estatus,
          observaciones: observaciones || ''
        })
      });

      if (!res.exito) {
        throw new Error(res.mensaje || 'No se pudo actualizar el estatus.');
      }

      window.dispatchEvent(new CustomEvent('copaci_data_updated', {
        detail: { tipo: 'constancia', folio: folio }
      }));

      return { folio: folio, estatus: estatus };
    },

    /**
     * Genera el HTML imprimible del comprobante digital de constancia.
     */
    generarComprobanteHTML: function (item) {
      if (!item || typeof item !== 'object') {
        return '<p>No se encontraron datos válidos para generar el comprobante.</p>';
      }

      const anio = new Date().getFullYear();
      const nombre = String(item.ciudadanoNombre || item.nombre || 'Ciudadano').toUpperCase();
      const estilo = estilos_estatus[item.estatus] || estilos_estatus['Pendiente'];
      const fecha = item.fechaFormateada || item.fecha_solicitud || '';
      const tiempo = item.tiempo_residencia || item.tiempoResidencia || 'No especificado';

      return `
        <div class="comprobante-documento" id="comprobante-impresion">
          <div class="comprobante-cabecera">
            <div class="comprobante-logo-copaci">
              <img src="img/compas.jpeg" alt="Escudo COPACI Granjas Guadalupe" class="comprobante-logo-img">
            </div>
            <div class="comprobante-institucion">
              <h3>CONSEJO DE PARTICIPACIÓN CIUDADANA (COPACI)</h3>
              <p><strong>COLONIA GRANJAS GUADALUPE</strong></p>
              <p>Cuautitlán Izcalli, Estado de México | Periodo 2024-2027</p>
              <div class="comprobante-tipo-doc">VISTA PREVIA DIGITAL — CONSTANCIA DE RESIDENCIA</div>
            </div>
          </div>

          <div class="alerta-demostrativa" role="note">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
            <span><strong>AVISO IMPORTANTE:</strong> Este documento es un <em>comprobante digital de solicitud</em> con fines de demostración académica escolar. <u>Requiere la validación física, firma autógrafa y sello oficial</u> por parte de la Mesa Directiva del COPACI para surtir efectos legales oficiales.</span>
          </div>

          <div class="comprobante-meta-grid">
            <div class="meta-caja">
              <span class="meta-etiqueta">Folio Único:</span>
              <span class="meta-valor folio-destacado">${item.folio || ''}</span>
            </div>
            <div class="meta-caja">
              <span class="meta-etiqueta">Fecha de Expedición/Solicitud:</span>
              <span class="meta-valor">${fecha}</span>
            </div>
            <div class="meta-caja">
              <span class="meta-etiqueta">Estado del Trámite:</span>
              <span class="meta-valor estatus-indicador ${estilo.clase}">
                <i class="fa-solid ${estilo.icono}" aria-hidden="true"></i> ${item.estatus || 'Pendiente'}
              </span>
            </div>
            <div class="meta-caja">
              <span class="meta-etiqueta">Vigencia Estimada:</span>
              <span class="meta-valor">90 días naturales posteriores a validación</span>
            </div>
          </div>

          <div class="comprobante-cuerpo">
            <p>Por medio del presente documento, la Mesa Directiva del Consejo de Participación Ciudadana (COPACI) de Granjas Guadalupe hace constar que el (la) C.:</p>
            <div class="comprobante-nombre-ciudadano">
              <strong>${nombre}</strong>
            </div>
            <p>Ha manifestado y acreditado tener su residencia habitual y domicilio en:</p>
            <div class="comprobante-direccion-box">
              <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
              <span>${item.direccion || ''}</span>
            </div>
            <p>Con un tiempo de radicación en la colonia señalado de: <strong>${tiempo}</strong>.</p>
            <p>Se expide el presente comprobante a solicitud expresa de la parte interesada para los fines legales, administrativos o académicos que correspondan al motivo: <em>"${item.motivo || ''}"</em>.</p>
          </div>

          <div class="comprobante-firmas-grid">
            <div class="caja-firma">
              <div class="linea-firma"></div>
              <strong>C. Presidente / Mesa Directiva</strong>
              <span>COPACI Granjas Guadalupe</span>
              <small>Firma y Aprobación</small>
            </div>
            <div class="caja-sello">
              <div class="circulo-sello">
                <i class="fa-solid fa-stamp" aria-hidden="true"></i>
                <span>SELLO OFICIAL COPACI</span>
                <small>${anio}</small>
              </div>
            </div>
            <div class="caja-firma">
              <div class="linea-firma"></div>
              <strong>${item.ciudadanoNombre || item.nombre || 'Ciudadano'}</strong>
              <span>Firma del Ciudadano Solicitante</span>
              <small>Aceptación bajo protesta de decir verdad</small>
            </div>
          </div>

          <div class="comprobante-pie">
            <p>Portal Ciudadano COPACI Granjas Guadalupe • Módulo de Trámites Comunitarios Digitales</p>
            <p class="cadena-digital">ID de Validación Digital: ${Math.random().toString(36).substring(2, 15).toUpperCase()}</p>
          </div>
        </div>
      `;
    }
  };

  // Exponer el módulo en el objeto global window
  window.CopaciConstancias = constancias;
})(window);
