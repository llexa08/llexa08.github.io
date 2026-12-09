/**
 * ============================================================================
 * COPACI Granjas Guadalupe - Módulo de Reportes Urbanos (Luminarias y Bacheo)
 * ============================================================================
 * Conectado a XAMPP / MySQL mediante los endpoints en /api/.
 * Reutiliza funciones comunes para reducir código repetido.
 */

(function (window) {
  'use strict';

  /**
   * Ejecuta peticiones JSON hacia los endpoints PHP de reportes.
   */
  async function peticion_rep(ruta, opciones = {}) {
    const res = await fetch(ruta, opciones);
    if (!res.ok) {
      throw new Error('Error de comunicación con el servidor (' + res.status + ').');
    }
    return res.json();
  }

  /**
   * Filtra una lista de reportes por usuario (ID o correo) si no es consulta global.
   */
  function filtrar_usuario(lista, uid, correo) {
    if (!uid && !correo) return lista;
    const correo_norm = correo ? correo.trim().toLowerCase() : '';
    return lista.filter(item => {
      const por_id = uid && (item.usuario_id == uid || item.usuarioId == uid);
      const por_correo = correo_norm && item.ciudadanoCorreo && item.ciudadanoCorreo.toLowerCase() === correo_norm;
      return por_id || por_correo;
    });
  }

  /**
   * Obtiene la lista de reportes ('luminarias' o 'bacheo') desde MySQL.
   */
  async function obtener_lista(clave, uid, correo) {
    try {
      const res = await peticion_rep('api/ob_rep.php');
      if (!res.exito || !Array.isArray(res[clave])) return [];
      return filtrar_usuario(res[clave], uid, correo);
    } catch (err) {
      console.error('Error al consultar ' + clave + ':', err);
      return [];
    }
  }

  /**
   * Actualiza el estatus de un reporte ('luminaria' o 'bacheo') en MySQL.
   */
  async function cambiar_estatus(tipo, folio, estatus) {
    const res = await peticion_rep('api/ac_rep.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: tipo, folio: folio, estatus: estatus })
    });

    if (!res.exito) {
      throw new Error(res.mensaje || 'No se pudo actualizar el reporte.');
    }

    window.dispatchEvent(new CustomEvent('copaci_data_updated', {
      detail: { tipo: tipo, folio: folio }
    }));
    return { folio: folio, estatus: estatus };
  }

  const reportes = {
    /**
     * Genera un folio dinámico con el prefijo indicado ('LUM' o 'BAC').
     */
    generarFolio: function (prefijo) {
      const anio = new Date().getFullYear();
      const num = String(Math.floor(1000 + Math.random() * 9000));
      return `${prefijo}-${anio}-${num}`;
    },

    /**
     * Registra un reporte de luminaria en MySQL.
     */
    crearReporteLuminaria: async function (datos, usuario) {
      if (!usuario) {
        throw new Error('Debes iniciar sesión como vecino para registrar un reporte.');
      }

      const calle = (datos.calle || '').trim();
      const entre = (datos.entreCalles || '').trim();
      const desc = (datos.descripcion || '').trim();
      const fecha = datos.fechaReporte || new Date().toISOString().split('T')[0];

      if (!calle) throw new Error('Por favor indica la calle o ubicación de la luminaria.');
      if (!entre) throw new Error('Por favor indica entre qué calles se ubica la luminaria.');
      if (!desc) throw new Error('Por favor describe la falla observada.');

      const res = await peticion_rep('api/guar_rep.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'luminaria',
          calle: calle,
          entreCalles: entre,
          descripcion: desc,
          fechaReporte: fecha,
          correo: usuario.correo || '',
          nombre_usuario: usuario.nombre || ''
        })
      });

      if (!res.exito) {
        throw new Error(res.mensaje || 'Error al guardar el reporte de luminaria.');
      }

      const nuevo = {
        folio: res.folio,
        tipo: 'Reporte de Luminaria',
        usuarioId: res.uid || usuario.id,
        ciudadanoNombre: usuario.nombre,
        ciudadanoCorreo: usuario.correo,
        calle: calle,
        entreCalles: entre,
        descripcion: desc,
        fechaReporte: fecha,
        estatus: 'Pendiente'
      };

      window.dispatchEvent(new CustomEvent('copaci_data_updated', { detail: { tipo: 'luminaria', item: nuevo } }));
      return nuevo;
    },

    obtenerLuminariasPorUsuario: function (uid, correo) {
      return obtener_lista('luminarias', uid, correo);
    },

    actualizarEstatusLuminaria: function (folio, estatus) {
      return cambiar_estatus('luminaria', folio, estatus);
    },

    /**
     * Registra un reporte de bacheo en MySQL.
     */
    crearReporteBacheo: async function (datos, usuario) {
      if (!usuario) {
        throw new Error('Debes iniciar sesión como vecino para registrar un reporte.');
      }

      const ubicacion = (datos.ubicacion || '').trim();
      const gravedad = datos.gravedad || '';
      const desc = (datos.descripcion || '').trim();

      if (!ubicacion) throw new Error('Por favor indica la calle o dirección exacta del bache.');
      if (!['Bajo', 'Medio', 'Alto'].includes(gravedad)) {
        throw new Error('Selecciona un nivel de gravedad válido (Bajo, Medio o Alto).');
      }
      if (!desc) throw new Error('Por favor describe la afectación del bache o daño en la vialidad.');

      const res = await peticion_rep('api/guar_rep.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'bacheo',
          ubicacion: ubicacion,
          gravedad: gravedad,
          descripcion: desc,
          correo: usuario.correo || '',
          nombre_usuario: usuario.nombre || ''
        })
      });

      if (!res.exito) {
        throw new Error(res.mensaje || 'Error al guardar el reporte de bacheo.');
      }

      const nuevo = {
        folio: res.folio,
        tipo: 'Reporte de Bacheo',
        usuarioId: res.uid || usuario.id,
        ciudadanoNombre: usuario.nombre,
        ciudadanoCorreo: usuario.correo,
        ubicacion: ubicacion,
        gravedad: gravedad,
        descripcion: desc,
        fechaFormateada: new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' }),
        estatus: 'Pendiente'
      };

      window.dispatchEvent(new CustomEvent('copaci_data_updated', { detail: { tipo: 'bacheo', item: nuevo } }));
      return nuevo;
    },

    obtenerBacheoPorUsuario: function (uid, correo) {
      return obtener_lista('bacheo', uid, correo);
    },

    actualizarEstatusBacheo: function (folio, estatus) {
      return cambiar_estatus('bacheo', folio, estatus);
    },

    /**
     * Buscador universal de folios (constancias, luminarias y bacheo) en MySQL.
     */
    buscarPorFolio: async function (folio) {
      if (!folio || typeof folio !== 'string' || folio.trim() === '') return null;
      const buscado = folio.trim().toUpperCase();

      try {
        // 1. Buscar en constancias
        if (window.CopaciConstancias) {
          const item = await window.CopaciConstancias.obtenerPorFolio(buscado);
          if (item) {
            return {
              categoria: 'Constancia Comunitaria',
              tipo: 'Constancia de Residencia',
              folio: item.folio,
              solicitante: item.ciudadanoNombre || item.nombre,
              detalle: `Motivo: ${item.motivo} | Domicilio: ${item.direccion}`,
              fecha: item.fechaFormateada || item.fecha_solicitud,
              estatus: item.estatus,
              observaciones: item.observacionesAdmin || item.observaciones || '',
              objetoOriginal: item
            };
          }
        }

        // 2. Buscar en luminarias y bacheo
        const res = await peticion_rep('api/ob_rep.php');
        if (!res.exito) return null;

        const lum = (res.luminarias || []).find(l => l.folio && l.folio.toUpperCase() === buscado);
        if (lum) {
          return {
            categoria: 'Servicios Públicos',
            tipo: 'Reporte de Luminaria',
            folio: lum.folio,
            solicitante: lum.ciudadanoNombre || 'Vecino COPACI',
            detalle: `Ubicación: ${lum.calle} (Entre: ${lum.entreCalles || lum.entre_calles}) — Falla: ${lum.descripcion}`,
            fecha: lum.fecha_reporte || lum.fechaFormateada,
            estatus: lum.estatus,
            observaciones: 'Reporte canalizado a alumbrado público.',
            objetoOriginal: lum
          };
        }

        const bac = (res.bacheo || []).find(b => b.folio && b.folio.toUpperCase() === buscado);
        if (bac) {
          return {
            categoria: 'Infraestructura Vial',
            tipo: 'Reporte de Bacheo',
            folio: bac.folio,
            solicitante: bac.ciudadanoNombre || 'Vecino COPACI',
            detalle: `Ubicación: ${bac.ubicacion} — Gravedad: ${bac.gravedad}`,
            fecha: bac.fechaFormateada || bac.fecha_registro,
            estatus: bac.estatus,
            observaciones: 'Reporte en programación de bacheo.',
            objetoOriginal: bac
          };
        }

        return null;
      } catch (err) {
        console.error('Error en buscarPorFolio:', err);
        return null;
      }
    }
  };

  window.CopaciReportes = reportes;
})(window);
