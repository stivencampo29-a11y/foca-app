// Avatar por defecto en formato SVG Data URL (No consume espacio en localStorage)
const FOTO_PERFIL_DEFECTO = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'><circle cx='64' cy='64' r='64' fill='%23e4e6eb'/><path d='M64 28a24 24 0 1 0 0 48 24 24 0 0 0 0-48zm0 56c-26.7 0-48 13.4-48 30 0 2.2 1.8 4 4 4h88c2.2 0 4-1.8 4-4 0-16.6-21.3-30-48-30z' fill='%238a8d91'/></svg>";

// Validar si el usuario actual tiene sanción activa
window.usuarioEstaSancionado = function(idUsuario) {
    let sanciones = JSON.parse(localStorage.getItem('foca_sanciones')) || {};
    const tiempoFin = sanciones[idUsuario];

    if (!tiempoFin) return false;

    if (Date.now() < tiempoFin) {
        const diasRestantes = Math.ceil((tiempoFin - Date.now()) / (1000 * 60 * 60 * 24));
        alert(`⛔ Tu cuenta está suspendida por infracción de normas. Podrás volver a publicar en ${diasRestantes} días.`);
        return true;
    } else {
        delete sanciones[idUsuario];
        localStorage.setItem('foca_sanciones', JSON.stringify(sanciones));
        return false;
    }
};

// ==========================================
// 1. FUNCIONES GLOBALES (ACCIONES DIRECTAS)
// ==========================================

window.listaFotosVisor = [];
window.indexFotoActual = 0;
window.paginaCarruselUsuarios = 0;
window.amigoChatActivo = null;

// Sistema de Notificaciones Flexible (Soporta Texto Directo u Objetos Complejos)
window.registrarNotificacion = function(param1, idPost = null, usuarioDestinoId = null) {
    let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    let nuevaNotif = {};

    if (typeof param1 === 'object' && param1 !== null) {
        nuevaNotif = {
            id: Date.now(),
            idPost: param1.postId || param1.idPost || idPost,
            usuarioOrigen: param1.usuarioOrigen || 'Un usuario',
            usuarioDestinoId: param1.usuarioDestinoId || usuarioDestinoId,
            mensaje: param1.mensaje || 'interactuó con tu contenido',
            texto: param1.texto || `${param1.usuarioOrigen || 'Un usuario'} ${param1.mensaje || ''}`.trim(),
            fecha: param1.fecha || (typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString()),
            leida: false
        };
    } else {
        nuevaNotif = {
            id: Date.now(),
            idPost: idPost,
            usuarioOrigen: 'Sistema',
            usuarioDestinoId: usuarioDestinoId,
            mensaje: param1,
            texto: param1,
            fecha: typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString(),
            leida: false
        };
    }

    notifs.unshift(nuevaNotif);
    localStorage.setItem('foca_notificaciones', JSON.stringify(notifs));

    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
    if (typeof window.renderizarPanelNotificaciones === 'function') {
        window.renderizarPanelNotificaciones();
    }
};

window.crearNotificacion = window.registrarNotificacion;

window.actualizarBadgeNotificaciones = function() {
    let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    let perfil = (typeof obtenerPerfilActivo === 'function') ? obtenerPerfilActivo() : (JSON.parse(localStorage.getItem('foca_perfil')) || { id: 'general' });
    
    let notifsUsuario = JSON.parse(localStorage.getItem('foca_notificaciones_usuario')) || {};
    let misNotifsSoporte = notifsUsuario[String(perfil.id)] || [];

    const noLeidasMuro = notifs.filter(n => !n.leida).length;
    const noLeidasSoporte = misNotifsSoporte.filter(n => !n.leida).length;
    const totalNoLeidas = noLeidasMuro + noLeidasSoporte;

    const badge = document.getElementById('badge-notificaciones');

    if (badge) {
        if (totalNoLeidas > 0) {
            badge.textContent = totalNoLeidas > 99 ? '99+' : totalNoLeidas;
            badge.style.display = 'inline-flex';
        } else {
            badge.style.display = 'none';
        }
    }
};

window.limpiarNotificacionesHuerfanas = function() {
    let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let album = JSON.parse(localStorage.getItem('foca_album')) || [];

    const notifsValidas = notifs.filter(n => {
        const idBuscado = n.idPost || n.postId;
        if (!idBuscado) return true;
        return posts.some(p => p.id == idBuscado) || album.some(f => f.id == idBuscado);
    });

    localStorage.setItem('foca_notificaciones', JSON.stringify(notifsValidas));
    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
};

window.abrirDesdeNotificacion = function(idPost) {
    const menuNotifs = document.getElementById('menu-desplegable-notificaciones');
    if (menuNotifs) menuNotifs.style.display = 'none';

    const modalBuzon = document.getElementById('modal-notificaciones');
    if (modalBuzon) modalBuzon.style.display = 'none';

    const panelFoca = document.getElementById('panel-notificaciones-foca');
    if (panelFoca) panelFoca.style.display = 'none';

    if (!idPost) return;

    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let album = JSON.parse(localStorage.getItem('foca_album')) || [];

    const post = posts.find(p => p.id == idPost);
    const fotoAlbum = album.find(f => f.id == idPost);

    if (!post && !fotoAlbum) {
        if (typeof window.mostrarModalInfoGlobal === 'function') {
            window.mostrarModalInfoGlobal(
                '⚠️ Contenido No Disponible',
                '<p style="text-align: center; margin: 15px 0;">Esta publicación ya no está disponible porque fue eliminada.</p>'
            );
        } else {
            alert('⚠️ Esta publicación ya no está disponible porque fue eliminada.');
        }
        if (typeof window.limpiarNotificacionesHuerfanas === 'function') {
            window.limpiarNotificacionesHuerfanas();
        }
        return;
    }

    const tieneMedia = fotoAlbum || (post && ((post.archivos && post.archivos.length > 0) || post.media));

    if (tieneMedia) {
        if (typeof window.abrirVisorImagen === 'function') {
            window.abrirVisorImagen(idPost);
        }
    } else if (post) {
        window.abrirVisorTexto(post);
    }
};

// ==========================================
// VISOR MODAL ESTILIZADO PARA POSTS DE TEXTO
// ==========================================
window.abrirVisorTexto = function(post) {
    let modal = document.getElementById('modal-visor-texto');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-visor-texto';
        modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(12px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px;';
        
        modal.onclick = (e) => {
            if (e.target.id === 'modal-visor-texto') {
                modal.style.display = 'none';
                document.body.style.overflow = 'auto';
            }
        };
        
        document.body.appendChild(modal);
    }

    let htmlPostCitadoModal = '';
    if (post.postCitado) {
        const mediaCitada = (post.postCitado.archivos && post.postCitado.archivos.length > 0) 
            ? `<img src="${post.postCitado.archivos[0].media}" style="width:100%; max-height:220px; object-fit:cover; border-radius:10px; margin-top:8px;">`
            : (post.postCitado.media ? `<img src="${post.postCitado.media}" style="width:100%; max-height:220px; object-fit:cover; border-radius:10px; margin-top:8px;">` : '');

        htmlPostCitadoModal = `
            <div style="margin-top: 14px; border: 1px solid rgba(255, 255, 255, 0.15); background: rgba(0,0,0,0.4); border-radius: 14px; padding: 14px; cursor: pointer;" onclick="document.getElementById('modal-visor-texto').style.display='none'; abrirDesdeNotificacion(${post.postCitado.id})">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                    <img src="${post.postCitado.fotoUsuario || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300'}" style="width: 26px; height: 26px; border-radius: 50%; object-fit: cover;">
                    <strong style="font-size: 13px;">${post.postCitado.nombreUsuario}</strong>
                    <span style="font-size: 11px; opacity: 0.6;">${post.postCitado.fecha}</span>
                </div>
                ${post.postCitado.texto ? `<p style="font-size: 14px; margin: 0; opacity: 0.9;">${post.postCitado.texto}</p>` : ''}
                ${mediaCitada}
            </div>
        `;
    }

    const htmlComentarios = window.generarHTMLComentarios ? window.generarHTMLComentarios(post) : '';
    const estiloLike = post.miVoto === 'like' ? 'background: #0066cc !important; color: #ffffff !important; font-weight: bold !important;' : '';
    const estiloDislike = post.miVoto === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important; font-weight: bold !important;' : '';

    modal.innerHTML = `
        <div style="background: rgba(22, 28, 36, 0.98); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 24px; max-width: 600px; width: 100%; max-height: 85vh; overflow-y: auto; padding: 24px; position: relative; box-shadow: 0 20px 50px rgba(0,0,0,0.6); color: #ffffff;">
            
            <button onclick="document.getElementById('modal-visor-texto').style.display='none'; document.body.style.overflow='auto';" style="position: absolute; top: 18px; right: 18px; background: rgba(255,255,255,0.1); border: none; color: #fff; width: 32px; height: 32px; border-radius: 50%; font-size: 16px; cursor: pointer; font-weight: bold;">✕</button>

            <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 18px; padding-right: 40px;">
                <img src="${post.fotoUsuario || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300'}" style="width: 50px; height: 50px; border-radius: 50%; object-fit: cover; border: 2px solid #0066cc;">
                <div>
                    <strong style="font-size: 17px; display: block; color: #ffffff;">${post.nombreUsuario || 'Usuario FOCA'}</strong>
                    <span style="font-size: 12px; opacity: 0.6;">${post.fecha || 'Reciente'}</span>
                </div>
            </div>

            <div style="background: rgba(255, 255, 255, 0.04); border-left: 4px solid #0066cc; padding: 16px 20px; border-radius: 12px; margin-bottom: 20px;">
                ${post.texto ? `<p style="font-size: 18px; line-height: 1.6; margin: 0; word-break: break-word; color: #f0f0f0;">${post.texto}</p>` : ''}
                ${htmlPostCitadoModal}
            </div>

            <div class="interacciones-post" style="display: flex; gap: 10px; margin-bottom: 20px;">
                <button class="btn-interaccion" style="${estiloLike}" onclick="accMeGusta(${post.id}, event); window.abrirVisorTexto(JSON.parse(localStorage.getItem('foca_publicaciones')).find(p=>p.id==${post.id}))">👍 ${post.likes || 0}</button>
                <button class="btn-interaccion" style="${estiloDislike}" onclick="accNoMeGusta(${post.id}); window.abrirVisorTexto(JSON.parse(localStorage.getItem('foca_publicaciones')).find(p=>p.id==${post.id}))">👎 ${post.dislikes || 0}</button>
                <button class="btn-interaccion" onclick="accComentar(${post.id})">💬 ${post.comentarios ? post.comentarios.length : 0}</button>
            </div>

            <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px;">
                <h4 style="margin: 0 0 10px 0; font-size: 14px; opacity: 0.8;">Comentarios</h4>
                ${htmlComentarios}
            </div>
        </div>
    `;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
};

window.abrirVisorImagen = function(idPost, esDesdeAlbum = false) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let album = JSON.parse(localStorage.getItem('foca_album')) || [];

    if (esDesdeAlbum) {
        window.listaFotosVisor = album;
        window.indexFotoActual = window.listaFotosVisor.findIndex(f => f.id == idPost);
    } else {
        let postEncontrado = posts.find(p => p.id == idPost);
        if (postEncontrado) {
            if (postEncontrado.archivos && postEncontrado.archivos.length > 0) {
                window.listaFotosVisor = postEncontrado.archivos.map(arch => ({
                    id: postEncontrado.id,
                    url: arch.media,
                    descripcion: postEncontrado.texto,
                    fechaHora: postEncontrado.fecha
                }));
            } else {
                window.listaFotosVisor = [postEncontrado];
            }
            window.indexFotoActual = 0;
        } else {
            let fotoAlbum = album.find(f => f.id == idPost);
            if (fotoAlbum) {
                window.listaFotosVisor = [fotoAlbum];
                window.indexFotoActual = 0;
            }
        }
    }

    if (window.indexFotoActual === -1) return;
    window.renderizarFotoEnVisor();
};

window.abrirVisorMultimedias = function(idPost) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (!post || !post.archivos || post.archivos.length === 0) return;

    window.listaFotosVisor = post.archivos.map(arch => ({
        id: post.id,
        url: arch.media,
        descripcion: post.texto,
        fechaHora: post.fecha
    }));

    window.indexFotoActual = 0;
    window.renderizarFotoEnVisor();
};

window.cambiarFotoVisor = function(direccion) {
    if (!window.listaFotosVisor || window.listaFotosVisor.length <= 1) return;

    window.indexFotoActual += direccion;

    if (window.indexFotoActual < 0) {
        window.indexFotoActual = window.listaFotosVisor.length - 1;
    } else if (window.indexFotoActual >= window.listaFotosVisor.length) {
        window.indexFotoActual = 0;
    }

    window.renderizarFotoEnVisor();
};

// ==========================================
// VISOR DE IMAGEN AMPLIDA (REACCIONES ESCALABLES)
// ==========================================

window.renderizarFotoEnVisor = function() {
    const itemActual = window.listaFotosVisor[window.indexFotoActual];
    if (!itemActual) return;

    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == itemActual.id) || {
        id: itemActual.id,
        nombreUsuario: itemActual.nombreUsuario || 'Usuario FOCA',
        fotoUsuario: itemActual.fotoUsuario || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300',
        media: itemActual.url || itemActual.media,
        texto: itemActual.descripcion || itemActual.texto,
        fecha: itemActual.fechaHora || itemActual.fecha || 'Hace un momento',
        likes: itemActual.likes || 0,
        dislikes: itemActual.dislikes || 0,
        miVoto: itemActual.miVoto || null,
        reaccionesDetalle: itemActual.reaccionesDetalle || {},
        comentarios: itemActual.comentarios || []
    };

    const total = window.listaFotosVisor.length;
    const actualNum = window.indexFotoActual + 1;

    const visorExistente = document.getElementById('visor-pantalla-completa');
    if (visorExistente) visorExistente.remove();

    const htmlComentarios = window.generarHTMLComentarios ? window.generarHTMLComentarios(post) : '';
    
    // 🎨 Determinar estilo y etiqueta acumulada de reacciones
    const mapaLocal = typeof REACCIONES_MAP !== 'undefined' ? REACCIONES_MAP : {
        'love': { emoji: '❤️', color: '#ff2d55' },
        'fire': { emoji: '🔥', color: '#ff9500' },
        'wow':  { emoji: '😮', color: '#ffcc00' },
        'haha': { emoji: '😂', color: '#ffcc00' },
        'clap': { emoji: '👏', color: '#34c759' }
    };

    const reaccionActiva = (post.miVoto && mapaLocal[post.miVoto]) ? mapaLocal[post.miVoto] : null;
    const estiloLikeVisor = reaccionActiva 
        ? `background: ${reaccionActiva.color}22; color: ${reaccionActiva.color}; border: 1px solid ${reaccionActiva.color}; font-weight: bold;`
        : '';

    const estiloDislikeVisor = post.miVoto === 'dislike' ? 'background: #dc3545; color: #ffffff; font-weight: bold;' : '';

    // 🚀 Generar etiqueta con los emojis más votados si existe la función global o calcularla localmente
    const etiquetaReacciones = typeof window.obtenerEtiquetaReaccionesMultiples === 'function' 
        ? window.obtenerEtiquetaReaccionesMultiples(post)
        : (reaccionActiva ? `${reaccionActiva.emoji} ${post.likes || 0}` : `❤️ ${post.likes || 0}`);

    const overlay = document.createElement('div');
    overlay.id = 'visor-pantalla-completa';
    overlay.className = 'visor-overlay-fullscreen';

    overlay.innerHTML = `
        <button onclick="if(typeof cerrarVisorFullscreen==='function') cerrarVisorFullscreen(); else document.getElementById('visor-pantalla-completa').remove(); document.body.style.overflow='auto';" class="btn-cerrar-visor-fullscreen" title="Cerrar">✕</button>

        <div class="contenido-visor-fullscreen">
            <div class="area-imagen-fullscreen">
                ${total > 1 ? `
                    <button onclick="event.stopPropagation(); cambiarFotoVisor(-1);" class="btn-nav-visor btn-nav-izq">❮</button>
                    <button onclick="event.stopPropagation(); cambiarFotoVisor(1);" class="btn-nav-visor btn-nav-der">❯</button>
                    <span class="contador-visor-fullscreen">📷 ${actualNum} / ${total}</span>
                ` : ''}

                <img src="${itemActual.url || itemActual.media || post.media}" class="imagen-fullscreen-real" alt="Imagen ampliada">
            </div>

            <div class="detalles-visor-fullscreen">
                <div class="cabecera-post-visor">
                    <img src="${post.fotoUsuario || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300'}" class="foto-avatar-visor">
                    <div class="info-user-visor">
                        <strong>${post.nombreUsuario}</strong>
                        <span class="fecha-visor">${post.fecha}</span>
                    </div>
                </div>

                ${post.texto ? `<p class="texto-visor">${post.texto}</p>` : ''}

                <div class="interacciones-post interacciones-visor" style="position: relative;">
                    <button class="btn-interaccion" style="${estiloLikeVisor}" onclick="accMeGustaVisor(${post.id}, event)">
                        ${etiquetaReacciones}
                    </button>
                    <button class="btn-interaccion" style="${estiloDislikeVisor}" onclick="accNoMeGustaVisor(${post.id})">👎 ${post.dislikes || 0}</button>
                    <button class="btn-interaccion" onclick="accComentarVisor(${post.id})">💬 ${post.comentarios ? post.comentarios.length : 0}</button>
                </div>

                <div class="seccion-comentarios-scroll">
                    ${htmlComentarios}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
};
// ==========================================
// ACCIONES INTERACTIVAS DENTRO DEL VISOR
// ==========================================

window.accMeGustaVisor = function(idPost, evento, reaccionClave = 'love') {
    if (typeof window.seleccionarReaccion === 'function') {
        window.seleccionarReaccion(idPost, reaccionClave, evento || window.event);
    } else if (typeof window.accMeGusta === 'function') {
        window.accMeGusta(idPost, reaccionClave);
    }
    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.accNoMeGustaVisor = function(idPost) {
    if (typeof window.accNoMeGusta === 'function') {
        window.accNoMeGusta(idPost);
    }
    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.accComentarVisor = function(idPost) {
    if (typeof window.accComentar === 'function') {
        window.accComentar(idPost);
    }
    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.cerrarVisorFullscreen = function() {
    const visor = document.getElementById('visor-pantalla-completa');
    if (visor) visor.remove();
    document.body.style.overflow = 'auto';
};

window.generarHTMLComentarios = function(post) {
    if (!post || !post.comentarios || post.comentarios.length === 0) return '';

    let html = `<div class="contenedor-comentarios">`;
    post.comentarios.forEach((c) => {
        const esObjeto = typeof c === 'object' && c !== null;
        const nombre = esObjeto ? (c.nombreUsuario || 'Usuario FOCA') : 'Usuario FOCA';
        const foto = esObjeto ? (c.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')) : '';
        const texto = esObjeto ? c.texto : c;
        const fecha = esObjeto ? (c.fecha || 'Hace un momento') : 'Hace un momento';
        const idComentario = esObjeto ? (c.id || Date.now()) : Date.now();
        const likes = esObjeto ? (c.likes || 0) : 0;
        const dislikes = esObjeto ? (c.dislikes || 0) : 0;
        const miVotoCom = esObjeto ? (c.miVoto || null) : null;
        const respuestas = (esObjeto && Array.isArray(c.respuestas)) ? c.respuestas : [];

        const estiloLikeCom = miVotoCom === 'like' ? 'background: #0066cc !important; color: #ffffff !important; font-weight: bold !important;' : '';
        const estiloDislikeCom = miVotoCom === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important; font-weight: bold !important;' : '';

        // Generar HTML de las Respuestas
        let htmlRespuestas = '';
        if (respuestas.length > 0) {
            htmlRespuestas += `<div class="lista-respuestas" style="margin-left: 20px; border-left: 2px solid rgba(255,255,255,0.1); padding-left: 10px; margin-top: 8px;">`;
            respuestas.forEach(r => {
                const rLikes = r.likes || 0;
                const rDislikes = r.dislikes || 0;
                const rEstiloLike = r.miVoto === 'like' ? 'background: #0066cc !important; color: #ffffff !important; font-weight: bold !important;' : '';
                const rEstiloDislike = r.miVoto === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important; font-weight: bold !important;' : '';
                const idResp = r.id || Date.now();

                htmlRespuestas += `
                    <div class="tarjeta-respuesta" style="margin-top: 6px;">
                        <div class="cabecera-comentario" style="display: flex; align-items: center; gap: 8px;">
                            <img src="${r.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" class="foto-comentario" style="width: 22px; height: 22px; border-radius: 50%; object-fit: cover;">
                            <strong class="nombre-comentario" style="font-size: 12px; color: #fff;">${r.nombreUsuario || 'Usuario'}</strong>
                            <span class="fecha-comentario" style="font-size: 10px; opacity: 0.6;">${r.fecha || ''}</span>
                        </div>
                        <p class="texto-comentario" style="font-size: 13px; margin: 4px 0; word-break: break-word; color: #ddd;">${r.texto || ''}</p>

                        <div class="acciones-respuesta" style="display: flex; gap: 6px;">
                            <button class="btn-respuesta-accion" style="${rEstiloLike}" onclick="accMeGustaRespuesta(${post.id}, ${idComentario}, ${idResp})">👍 ${rLikes}</button>
                            <button class="btn-respuesta-accion" style="${rEstiloDislike}" onclick="accNoMeGustaRespuesta(${post.id}, ${idComentario}, ${idResp})">👎 ${rDislikes}</button>
                            <button class="btn-respuesta-accion btn-reportar-comentario" onclick="if(typeof reportarComentarioOfensivo==='function') reportarComentarioOfensivo(${post.id}, ${idComentario}, '${r.nombreUsuario}', '${r.texto}'); else alert('Reporte enviado.');">🚩 Reportar</button>
                        </div>
                    </div>
                `;
            });
            htmlRespuestas += `</div>`;
        }

        // HTML del Comentario Principal
        html += `
            <div class="tarjeta-comentario" style="border-radius: 12px; padding: 10px; margin-top: 8px; background: rgba(255, 255, 255, 0.05);">
                <div class="cabecera-comentario" style="display: flex; align-items: center; gap: 8px;">
                    <img src="${foto}" class="foto-comentario" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">
                    <strong class="nombre-comentario" style="font-size: 13px; color: #fff;">${nombre}</strong>
                    <span class="fecha-comentario" style="font-size: 11px; opacity: 0.6;">${fecha}</span>
                </div>
                <p class="texto-comentario" style="font-size: 14px; line-height: 1.4; margin: 6px 0; word-break: break-word; color: #eee;">${texto}</p>

                <div class="acciones-comentario" style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button class="btn-comentario-accion" style="${estiloLikeCom}" onclick="accMeGustaComentario(${post.id}, ${idComentario})">👍 ${likes}</button>
                    <button class="btn-comentario-accion" style="${estiloDislikeCom}" onclick="accNoMeGustaComentario(${post.id}, ${idComentario})">👎 ${dislikes}</button>
                    <button class="btn-comentario-accion" onclick="accResponderComentario(${post.id}, ${idComentario})">↩️ Responder</button>
                    <button class="btn-comentario-accion btn-reportar-comentario" onclick="if(typeof reportarComentarioOfensivo==='function') reportarComentarioOfensivo(${post.id}, ${idComentario}, '${nombre}', '${texto}'); else alert('Reporte enviado.');">🚩 Reportar</button>
                </div>

                ${htmlRespuestas}
            </div>
        `;
    });
    html += `</div>`;
    return html;
};

window.accMeGustaComentario = function(idPost, idComentario) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post && post.comentarios) {
        let com = post.comentarios.find(c => typeof c === 'object' && c.id == idComentario);
        if (com) {
            if (!com.miVoto) com.miVoto = null;

            if (com.miVoto === 'like') {
                com.likes = Math.max(0, (com.likes || 0) - 1);
                com.miVoto = null;
            } else if (com.miVoto === 'dislike') {
                com.dislikes = Math.max(0, (com.dislikes || 0) - 1);
                com.likes = (com.likes || 0) + 1;
                com.miVoto = 'like';
                if (typeof window.registrarNotificacion === 'function') {
                    const perfil = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : { nombre: 'Un usuario' };
                    window.registrarNotificacion({
                        postId: idPost,
                        usuarioOrigen: perfil.nombre,
                        usuarioDestinoId: com.usuarioId || post.usuarioId,
                        mensaje: 'le dio Me gusta a tu comentario',
                        texto: `<strong>${perfil.nombre}</strong> reaccionó a tu comentario`
                    });
                }
            } else {
                com.likes = (com.likes || 0) + 1;
                com.miVoto = 'like';
                if (typeof window.registrarNotificacion === 'function') {
                    const perfil = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : { nombre: 'Un usuario' };
                    window.registrarNotificacion({
                        postId: idPost,
                        usuarioOrigen: perfil.nombre,
                        usuarioDestinoId: com.usuarioId || post.usuarioId,
                        mensaje: 'le dio Me gusta a tu comentario',
                        texto: `<strong>${perfil.nombre}</strong> reaccionó a tu comentario`
                    });
                }
            }

            localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
            if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
            
            if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                window.renderizarFotoEnVisor();
            }
        }
    }
};

window.accNoMeGustaComentario = function(idPost, idComentario) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post && post.comentarios) {
        let com = post.comentarios.find(c => typeof c === 'object' && c.id == idComentario);
        if (com) {
            if (!com.miVoto) com.miVoto = null;

            if (com.miVoto === 'dislike') {
                com.dislikes = Math.max(0, (com.dislikes || 0) - 1);
                com.miVoto = null;
            } else if (com.miVoto === 'like') {
                com.likes = Math.max(0, (com.likes || 0) - 1);
                com.dislikes = (com.dislikes || 0) + 1;
                com.miVoto = 'dislike';
            } else {
                com.dislikes = (com.dislikes || 0) + 1;
                com.miVoto = 'dislike';
            }

            localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
            if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
            if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                window.renderizarFotoEnVisor();
            }
        }
    }
};

// 🔔 Función de Reacción Única que lee el mapa de emojis (REACIONES_MAP)
window.accMeGusta = function(idPost, reaccionClave = 'love') {
    if (typeof window.seleccionarReaccion === 'function') {
        window.seleccionarReaccion(idPost, reaccionClave);
        return;
    }

    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post) {
        if (!post.miVoto) post.miVoto = null;
        const claveElegida = reaccionClave || 'love';

        if (post.miVoto === claveElegida) {
            post.likes = Math.max(0, (post.likes || 0) - 1);
            post.miVoto = null;
        } else {
            if (post.miVoto === 'dislike') {
                post.dislikes = Math.max(0, (post.dislikes || 0) - 1);
            }
            if (!post.miVoto || post.miVoto === 'dislike') {
                post.likes = (post.likes || 0) + 1;
            }
            post.miVoto = claveElegida;

            if (typeof window.registrarNotificacion === 'function') {
                const perfil = typeof window.obtenerPerfilActivo === 'function' 
                    ? window.obtenerPerfilActivo() 
                    : (JSON.parse(localStorage.getItem('foca_perfil')) || { nombre: 'Un usuario' });
                
                const mapaLocal = typeof REACCIONES_MAP !== 'undefined' ? REACCIONES_MAP : { 'love': { emoji: '❤️' } };
                const infoReaccion = mapaLocal[claveElegida] || { emoji: '❤️' };

                window.registrarNotificacion({
                    postId: idPost,
                    usuarioOrigen: perfil.nombre,
                    usuarioDestinoId: post.usuarioId,
                    mensaje: `reaccionó con ${infoReaccion.emoji} a tu publicación`,
                    texto: `<strong>${perfil.nombre}</strong> reaccionó con ${infoReaccion.emoji} a tu publicación`
                });
            }
        }

        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
        if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
        if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
            window.renderizarFotoEnVisor();
        }
    }
};

window.accNoMeGusta = function(idPost) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post) {
        if (!post.miVoto) post.miVoto = null;

        if (post.miVoto === 'dislike') {
            post.dislikes = Math.max(0, (post.dislikes || 0) - 1);
            post.miVoto = null;
        } else if (post.miVoto === 'like' || post.miVoto) {
            post.likes = Math.max(0, (post.likes || 0) - 1);
            post.dislikes = (post.dislikes || 0) + 1;
            post.miVoto = 'dislike';
        } else {
            post.dislikes = (post.dislikes || 0) + 1;
            post.miVoto = 'dislike';
        }

        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
        if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
        if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
            window.renderizarFotoEnVisor();
        }
    }
};

window.accEliminar = function(idPost) {
    if (confirm('¿Quieres eliminar esta publicación de tu muro, noticias y álbum?')) {
        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        posts = posts.filter(p => p.id != idPost);
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

        let album = JSON.parse(localStorage.getItem('foca_album')) || [];
        album = album.filter(f => f.id != idPost);
        localStorage.setItem('foca_album', JSON.stringify(album));

        const visor = document.getElementById('visor-pantalla-completa');
        if (visor) visor.remove();

        const modal = document.getElementById('modal-info');
        if (modal) modal.style.display = 'none';

        if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
    }
};
window.accEliminarFotoAlbum = window.accEliminar;

// ==========================================
// MÓDULO DE FONDOS MULTIPLATAFORMA (MÓVIL & PC)
// ==========================================

const FONDOS_PREDEFINIDOS = {
    oceano: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1920',
    bosque: 'https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=1920'
};

// Inyectar Modal Glassmorphism Multiplataforma
function asegurarModalFondoEnDOM() {
    let modal = document.getElementById('modal-selector-fondo-foca');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-selector-fondo-foca';
        modal.style.cssText = 'display: none; position: fixed; inset: 0; background: rgba(0, 0, 0, 0.75); backdrop-filter: blur(16px); z-index: 9999999; align-items: center; justify-content: center; padding: 20px;';
        
        modal.innerHTML = `
            <div style="background: rgba(18, 24, 38, 0.88); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 24px; width: 100%; max-width: 400px; padding: 22px; box-shadow: 0 25px 60px rgba(0,0,0,0.8), 0 0 35px rgba(0, 102, 204, 0.15); color: #ffffff; text-align: center; font-family: system-ui, -apple-system, sans-serif; position: relative; animation: focaModalPop 0.3s cubic-bezier(0.16, 1, 0.3, 1);">
                
                <!-- Cabecera -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px;">
                    <div>
                        <h3 style="margin: 0; font-size: 17px; font-weight: 700; background: linear-gradient(135deg, #0066cc, #00d4ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; text-align: left;">
                            🖼️ Fondo de Pantalla
                        </h3>
                        <p style="margin: 2px 0 0 0; font-size: 11px; opacity: 0.6; text-align: left;">Personaliza la atmósfera de tu espacio</p>
                    </div>
                    <button onclick="cerrarModalFondo()" style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12); color: #fff; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-weight: bold; font-size: 13px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;" onmouseover="this.style.background='rgba(255,59,48,0.2)'" onmouseout="this.style.background='rgba(255,255,255,0.08)'">✕</button>
                </div>

                <!-- Grilla Visual de Miniaturas -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                    
                    <!-- Tarjeta Océano -->
                    <div class="tarjeta-opcion-fondo" onclick="aplicarFondoPantalla('${FONDOS_PREDEFINIDOS.oceano}', 'oceano'); cerrarModalFondo();">
                        <div class="preview-fondo" style="background-image: url('${FONDOS_PREDEFINIDOS.oceano}');"></div>
                        <div class="info-fondo">
                            <span>🌊 Océano</span>
                        </div>
                    </div>

                    <!-- Tarjeta Bosque -->
                    <div class="tarjeta-opcion-fondo" onclick="aplicarFondoPantalla('${FONDOS_PREDEFINIDOS.bosque}', 'bosque'); cerrarModalFondo();">
                        <div class="preview-fondo" style="background-image: url('${FONDOS_PREDEFINIDOS.bosque}');"></div>
                        <div class="info-fondo">
                            <span>🌲 Bosque</span>
                        </div>
                    </div>
                </div>

                <!-- Botones de Acción (Generalista Móvil / PC) -->
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <button class="btn-accion-fondo" onclick="document.getElementById('input-fondo-dispositivo').click();">
                        <span style="font-size: 16px;">📂</span>
                        <span>Elegir de tu dispositivo</span>
                    </button>

                    <button class="btn-accion-fondo btn-reset" onclick="aplicarFondoPantalla('defecto', 'defecto'); cerrarModalFondo();">
                        <span style="font-size: 16px;">✨</span>
                        <span>Restablecer Adaptativo por Defecto</span>
                    </button>
                </div>

                <!-- Input Oculto (Abre Galería en Móvil y Archivos en PC) -->
                <input type="file" id="input-fondo-dispositivo" accept="image/*" style="display: none;" onchange="procesarFotoDispositivo(event)">
            </div>
        `;
        document.body.appendChild(modal);

        // Estilos CSS
        if (!document.getElementById('estilos-modal-fondo-foca')) {
            const style = document.createElement('style');
            style.id = 'estilos-modal-fondo-foca';
            style.textContent = `
                @keyframes focaModalPop {
                    from { opacity: 0; transform: scale(0.94) translateY(10px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }
                .tarjeta-opcion-fondo {
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 16px;
                    overflow: hidden;
                    cursor: pointer;
                    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .tarjeta-opcion-fondo:hover, .tarjeta-opcion-fondo:active {
                    transform: translateY(-3px);
                    border-color: #0066cc;
                    box-shadow: 0 8px 20px rgba(0, 102, 204, 0.3);
                }
                .preview-fondo {
                    height: 75px;
                    background-size: cover;
                    background-position: center;
                    transition: transform 0.4s ease;
                }
                .tarjeta-opcion-fondo:hover .preview-fondo {
                    transform: scale(1.08);
                }
                .info-fondo {
                    padding: 8px;
                    font-size: 12.5px;
                    font-weight: 600;
                    background: rgba(0, 0, 0, 0.4);
                    backdrop-filter: blur(4px);
                    text-align: center;
                    color: #fff;
                }
                .btn-accion-fondo {
                    width: 100%;
                    padding: 12px 16px;
                    background: rgba(0, 102, 204, 0.15);
                    border: 1px solid rgba(0, 102, 204, 0.3);
                    border-radius: 14px;
                    color: #ffffff;
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    transition: all 0.2s ease;
                }
                .btn-accion-fondo:hover, .btn-accion-fondo:active {
                    background: #0066cc;
                    border-color: #0066cc;
                    box-shadow: 0 4px 15px rgba(0, 102, 204, 0.4);
                    transform: translateY(-1px);
                }
                .btn-accion-fondo.btn-reset {
                    background: rgba(255, 255, 255, 0.05);
                    border-color: rgba(255, 255, 255, 0.1);
                    color: rgba(255, 255, 255, 0.8);
                }
                .btn-accion-fondo.btn-reset:hover {
                    background: rgba(255, 255, 255, 0.12);
                    color: #fff;
                    box-shadow: none;
                }
            `;
            document.head.appendChild(style);
        }
    }
    return modal;
}

window.aplicarFondoPantalla = function(valFondo, tipo = 'url') {
    const body = document.body;

    if (!valFondo || valFondo === 'defecto') {
        body.style.backgroundImage = 'none';
        body.style.backgroundColor = '';
        localStorage.removeItem('foca_fondo_pantalla');
        localStorage.removeItem('foca_tipo_fondo');
        return;
    }

    body.style.backgroundImage = `url("${valFondo}")`;
    body.style.backgroundSize = 'cover';
    body.style.backgroundPosition = 'center';
    body.style.backgroundAttachment = 'fixed';
    body.style.backgroundRepeat = 'no-repeat';

    localStorage.setItem('foca_fondo_pantalla', valFondo);
    localStorage.setItem('foca_tipo_fondo', tipo);
};

window.procesarFotoDispositivo = function(e) {
    const archivo = e.target.files[0];
    if (archivo) {
        const reader = new FileReader();
        reader.onload = function(evt) {
            window.aplicarFondoPantalla(evt.target.result, 'personal');
            window.cerrarModalFondo();
        };
        reader.readAsDataURL(archivo);
    }
};

window.abrirModalFondo = function(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const modal = asegurarModalFondoEnDOM();
    modal.style.display = 'flex';
};

window.cerrarModalFondo = function() {
    const modal = document.getElementById('modal-selector-fondo-foca');
    if (modal) modal.style.display = 'none';
};

document.addEventListener('DOMContentLoaded', () => {
    asegurarModalFondoEnDOM();

    const fondoGuardado = localStorage.getItem('foca_fondo_pantalla');
    const tipoGuardado = localStorage.getItem('foca_tipo_fondo');

    if (fondoGuardado) {
        window.aplicarFondoPantalla(fondoGuardado, tipoGuardado);
    }

    const btnFondo = document.getElementById('btn-cambiar-fondo');
    if (btnFondo) {
        btnFondo.onclick = function(e) {
            window.abrirModalFondo(e);
        };
    }
});

window.guardarCambiosPerfil = function() {
    const perfilGuardado = JSON.parse(localStorage.getItem('foca_perfil')) || {};
    const editNombre = document.getElementById('edit-nombre');
    const editProf = document.getElementById('edit-profesion');
    const editUbi = document.getElementById('edit-ubicacion');

    perfilGuardado.nombre = editNombre ? editNombre.value.trim() : (perfilGuardado.nombre || 'Usuario FOCA');
    perfilGuardado.profesion = editProf ? editProf.value.trim() : (perfilGuardado.profesion || '💻 Desarrollador Web');
    perfilGuardado.ubicacion = editUbi ? editUbi.value.trim() : (perfilGuardado.ubicacion || '📍 Alicante, España');

    localStorage.setItem('foca_perfil', JSON.stringify(perfilGuardado));

    const modal = document.getElementById('modal-info');
    if (modal) modal.style.display = 'none';

    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
};

window.obtenerPerfilActivo = function() {
    let perfil = JSON.parse(localStorage.getItem('foca_perfil')) || {
        nombre: 'Usuario',
        foto: FOTO_PERFIL_DEFECTO
    };

    if (!perfil.foto || perfil.foto.trim() === '') {
        perfil.foto = FOTO_PERFIL_DEFECTO;
    }

    return perfil;
};

function obtenerFechaHoraActual() {
    const ahora = new Date();
    const fechaFormateada = ahora.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaFormateada = ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `${fechaFormateada} a las ${horaFormateada}`;
}

window.accComentar = function(idPost) {
    const texto = prompt('Escribe tu comentario (máximo 250 caracteres):');
    if (texto && texto.trim() !== '') {
        if (texto.trim().length > 250) {
            alert('El comentario es demasiado largo. Debe tener máximo 250 caracteres.');
            return;
        }

        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        let post = posts.find(p => p.id == idPost);
        const perfil = window.obtenerPerfilActivo();

        if (post) {
            if (!post.comentarios) post.comentarios = [];

            const nuevoComentario = {
                id: Date.now(),
                nombreUsuario: perfil.nombre,
                fotoUsuario: perfil.foto,
                texto: texto.trim(),
                fecha: obtenerFechaHoraActual(),
                likes: 0,
                dislikes: 0,
                miVoto: null,
                respuestas: []
            };

            post.comentarios.push(nuevoComentario);
            localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

            window.registrarNotificacion({
                postId: idPost,
                usuarioOrigen: perfil.nombre,
                usuarioDestinoId: post.usuarioId,
                mensaje: `comentó: "${texto.trim().substring(0, 25)}..."`
            });

            if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
            if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                window.renderizarFotoEnVisor();
            }
        }
    }
};

window.accResponderComentario = function(idPost, idComentario) {
    const texto = prompt('Escribe tu respuesta (máximo 250 caracteres):');
    if (texto && texto.trim() !== '') {
        if (texto.trim().length > 250) {
            alert('La respuesta es demasiado larga. Debe tener máximo 250 caracteres.');
            return;
        }

        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        let post = posts.find(p => p.id == idPost);
        const perfil = window.obtenerPerfilActivo();

        if (post && post.comentarios) {
            let comentarioPadre = post.comentarios.find(c => (typeof c === 'object' && c.id == idComentario));
            
            if (comentarioPadre) {
                if (!comentarioPadre.respuestas) comentarioPadre.respuestas = [];
                comentarioPadre.respuestas.push({
                    id: Date.now(),
                    nombreUsuario: perfil.nombre,
                    fotoUsuario: perfil.foto,
                    texto: texto.trim(),
                    fecha: obtenerFechaHoraActual()
                });

                localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

                window.registrarNotificacion({
                    postId: idPost,
                    usuarioOrigen: perfil.nombre,
                    usuarioDestinoId: comentarioPadre.usuarioId || post.usuarioId,
                    mensaje: 'respondió a un comentario'
                });

                if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
                if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                    window.renderizarFotoEnVisor();
                }
            }
        }
    }
};

window.accCompartir = function(idPost) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let postOriginal = posts.find(p => p.id == idPost);

    if (!postOriginal) {
        alert("La publicación original ya no está disponible.");
        return;
    }

    let modal = document.getElementById('modal-compartir-post');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-compartir-post';
        modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(10px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px;';
        document.body.appendChild(modal);
    }

    const fotoPostOriginal = (postOriginal.archivos && postOriginal.archivos.length > 0) 
        ? postOriginal.archivos[0].media 
        : (postOriginal.media || null);

    modal.innerHTML = `
        <div style="background: rgba(22, 28, 36, 0.98); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 20px; max-width: 520px; width: 100%; padding: 24px; box-shadow: 0 20px 50px rgba(0,0,0,0.6); color: #ffffff; position: relative;">
            
            <button onclick="document.getElementById('modal-compartir-post').style.display='none'" style="position: absolute; top: 16px; right: 16px; background: rgba(255,255,255,0.1); border: none; color: #fff; width: 30px; height: 30px; border-radius: 50%; font-size: 14px; cursor: pointer;">✕</button>
            
            <h3 style="margin: 0 0 16px 0; font-size: 18px; display: flex; align-items: center; gap: 8px;">🔁 Recomendar publicación</h3>

            <textarea id="input-pensamiento-compartir" placeholder="¿Qué opinas sobre esto? Añade tu pensamiento..." style="width: 100%; min-height: 90px; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 12px; color: #fff; padding: 12px; font-size: 15px; resize: vertical; outline: none; margin-bottom: 16px; box-sizing: border-box;"></textarea>

            <div style="border: 1px solid rgba(255, 255, 255, 0.15); background: rgba(0, 0, 0, 0.3); border-radius: 14px; padding: 12px; margin-bottom: 20px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                    <img src="${postOriginal.fotoUsuario || FOTO_PERFIL_DEFECTO}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">
                    <strong style="font-size: 13px;">${postOriginal.nombreUsuario || 'Usuario FOCA'}</strong>
                    <span style="font-size: 11px; opacity: 0.6;">${postOriginal.fecha || ''}</span>
                </div>
                ${postOriginal.texto ? `<p style="font-size: 13px; opacity: 0.9; margin: 0 0 8px 0; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">${postOriginal.texto}</p>` : ''}
                ${fotoPostOriginal ? `<img src="${fotoPostOriginal}" style="width: 100%; max-height: 140px; object-fit: cover; border-radius: 8px;">` : ''}
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 12px;">
                <button onclick="document.getElementById('modal-compartir-post').style.display='none'" style="background: transparent; border: none; color: #ccc; padding: 10px 18px; border-radius: 8px; cursor: pointer;">Cancelar</button>
                <button onclick="window.confirmarCompartirPost(${postOriginal.id})" style="background: #0066cc; color: #fff; border: none; padding: 10px 22px; border-radius: 10px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px rgba(0, 102, 204, 0.4);">Publicar</button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
};

window.confirmarCompartirPost = function(idPost) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let postOriginal = posts.find(p => p.id == idPost);
    if (!postOriginal) return;

    const comentarioInput = document.getElementById('input-pensamiento-compartir');
    const textoPensamiento = comentarioInput ? comentarioInput.value.trim() : '';
    const perfil = window.obtenerPerfilActivo();

    const nuevoPost = {
        id: Date.now(),
        nombreUsuario: perfil.nombre,
        fotoUsuario: perfil.foto,
        texto: textoPensamiento,
        fecha: obtenerFechaHoraActual(),
        likes: 0,
        dislikes: 0,
        miVoto: null,
        comentarios: [],
        postCitado: {
            id: postOriginal.id,
            nombreUsuario: postOriginal.nombreUsuario,
            fotoUsuario: postOriginal.fotoUsuario,
            texto: postOriginal.texto,
            fecha: postOriginal.fecha,
            media: (postOriginal.archivos && postOriginal.archivos.length > 0) ? postOriginal.archivos[0].media : postOriginal.media
        }
    };

    posts.unshift(nuevoPost);
    localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

    const modal = document.getElementById('modal-compartir-post');
    if (modal) modal.style.display = 'none';

    window.registrarNotificacion({
        postId: nuevoPost.id,
        usuarioOrigen: perfil.nombre,
        usuarioDestinoId: postOriginal.usuarioId,
        mensaje: 'compartió tu publicación'
    });

    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
};
// ==========================================
// FASE 2: SISTEMA DE AMISTAD Y SOLICITUDES
// ==========================================

window.enviarSolicitudAmistad = function(idUsuario) {
    let solicitudes = JSON.parse(localStorage.getItem('foca_solicitudes')) || {};
    const usuarios = window.usuariosComunidad || JSON.parse(localStorage.getItem('foca_usuarios')) || [];
    const usuario = usuarios.find(u => u.id == idUsuario);

    if (!usuario) return;

    if (solicitudes[idUsuario] === 'pendiente') {
        if (confirm(`¿Quieres cancelar la solicitud de amistad enviada a ${usuario.nombre}?`)) {
            delete solicitudes[idUsuario];
            localStorage.setItem('foca_solicitudes', JSON.stringify(solicitudes));
            
            window.registrarNotificacion({
                usuarioOrigen: 'Sistema',
                mensaje: `Cancelaste la solicitud de amistad a ${usuario.nombre}`
            });

            if (typeof window.renderizarTarjetasUsuarios === 'function') {
                window.renderizarTarjetasUsuarios(document.getElementById('input-buscador-usuarios')?.value.trim() || '');
            }
        }
        return;
    }

    if (solicitudes[idUsuario] === 'aceptado') {
        if (confirm(`¿Estás seguro de que quieres eliminar a ${usuario.nombre} de tus amigos?`)) {
            delete solicitudes[idUsuario];
            localStorage.setItem('foca_solicitudes', JSON.stringify(solicitudes));

            let elStatAmigos = document.getElementById('stat-amigos');
            if (elStatAmigos) {
                let actual = parseInt(elStatAmigos.textContent) || 0;
                elStatAmigos.textContent = Math.max(0, actual - 1);
            }

            window.registrarNotificacion({
                usuarioOrigen: 'Sistema',
                mensaje: `Eliminaste a ${usuario.nombre} de tus amigos`
            });

            if (typeof window.renderizarTarjetasUsuarios === 'function') {
                window.renderizarTarjetasUsuarios(document.getElementById('input-buscador-usuarios')?.value.trim() || '');
            }
        }
        return;
    }

    solicitudes[idUsuario] = 'pendiente';
    localStorage.setItem('foca_solicitudes', JSON.stringify(solicitudes));

    window.registrarNotificacion({
        usuarioOrigen: 'Sistema',
        mensaje: `Enviaste una solicitud de amistad a ${usuario.nombre}`
    });

    setTimeout(() => {
        window.recibirSolicitudSimulada(usuario);
    }, 3000);

    if (typeof window.renderizarTarjetasUsuarios === 'function') {
        window.renderizarTarjetasUsuarios(document.getElementById('input-buscador-usuarios')?.value.trim() || '');
    }
};

window.recibirSolicitudSimulada = function(usuario) {
    let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    
    notifs.unshift({
        id: Date.now(),
        idUsuarioRemitente: usuario.id,
        nombreRemitente: usuario.nombre,
        fotoRemitente: usuario.foto,
        usuarioOrigen: usuario.nombre,
        mensaje: `quiere ser tu amigo en FOCA.`,
        texto: `👥 <strong>${usuario.nombre}</strong> quiere ser tu amigo en FOCA.`,
        fecha: typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString(),
        esSolicitudAmistad: true,
        estadoSolicitud: 'pendiente',
        leida: false
    });

    localStorage.setItem('foca_notificaciones', JSON.stringify(notifs));
    
    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
    if (typeof window.renderizarPanelNotificaciones === 'function') {
        window.renderizarPanelNotificaciones();
    }
};

window.responderSolicitud = function(idNotificacion, idUsuarioRemitente, aceptar) {
    let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    let solicitudes = JSON.parse(localStorage.getItem('foca_solicitudes')) || {};
    let notif = notifs.find(n => n.id == idNotificacion);

    if (notif) {
        if (aceptar) {
            notif.estadoSolicitud = 'aceptada';
            notif.mensaje = `Aceptaste la solicitud de amistad.`;
            notif.texto = `✅ Aceptaste la solicitud de amistad de ${notif.nombreRemitente || 'este usuario'}.`;
            solicitudes[idUsuarioRemitente] = 'aceptado';

            let elStatAmigos = document.getElementById('stat-amigos');
            if (elStatAmigos) {
                let actual = parseInt(elStatAmigos.textContent) || 0;
                elStatAmigos.textContent = actual + 1;
            }
        } else {
            notif.estadoSolicitud = 'rechazada';
            notif.mensaje = `Rechazaste la solicitud de amistad.`;
            notif.texto = `❌ Rechazaste la solicitud de amistad de ${notif.nombreRemitente || 'este usuario'}.`;
            solicitudes[idUsuarioRemitente] = 'rechazado';
        }

        localStorage.setItem('foca_notificaciones', JSON.stringify(notifs));
        localStorage.setItem('foca_solicitudes', JSON.stringify(solicitudes));

        if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
        if (typeof window.renderizarPanelNotificaciones === 'function') window.renderizarPanelNotificaciones();

        if (typeof window.renderizarTarjetasUsuarios === 'function') {
            window.renderizarTarjetasUsuarios(document.getElementById('input-buscador-usuarios')?.value.trim() || '');
        }
    }
};

// ==========================================
// ELIMINAR CHAT INDIVIDUAL
// ==========================================
window.eliminarChatIndividual = function(idAmigo, nombreAmigo = 'este usuario', evento) {
    if (evento) {
        if (evento.preventDefault) evento.preventDefault();
        if (evento.stopPropagation) evento.stopPropagation();
    }

    const confirmar = confirm(`¿Borrar todo el historial de mensajes con ${nombreAmigo}?`);
    if (!confirmar) return;

    const idStr = String(idAmigo);

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    Object.keys(todosChats).forEach(clave => {
        if (clave === idStr || clave.includes(idStr)) {
            delete todosChats[clave];
        }
    });
    localStorage.setItem('foca_chats', JSON.stringify(todosChats));

    let todosMensajes = JSON.parse(localStorage.getItem('foca_mensajes')) || {};
    Object.keys(todosMensajes).forEach(clave => {
        if (clave === idStr || clave.includes(idStr)) {
            delete todosMensajes[clave];
        }
    });
    localStorage.setItem('foca_mensajes', JSON.stringify(todosMensajes));

    if (window.amigoChatActivo && String(window.amigoChatActivo.id) === idStr) {
        const contenedorMensajes = document.getElementById('contenedor-mensajes-chat');
        if (contenedorMensajes) {
            contenedorMensajes.innerHTML = `<p style="text-align: center; font-size: 13px; margin-top: 20px; opacity: 0.8;">Conversación eliminada. Comienza a chatear con ${nombreAmigo} 👋</p>`;
        }
    }

    if (typeof window.renderizarListaAmigosChat === 'function') window.renderizarListaAmigosChat();
    if (typeof window.actualizarBurbujasFlotantes === 'function') window.actualizarBurbujasFlotantes();

    alert(`Se ha borrado el historial de conversación con ${nombreAmigo}.`);
};

// Helper para obtener la lista de amigos ordenada
window.obtenerAmigosConFallback = function() {
    if (typeof window.obtenerAmigosOrdenadosPorPrioridad === 'function') {
        return window.obtenerAmigosOrdenadosPorPrioridad();
    }
    const solicitudes = JSON.parse(localStorage.getItem('foca_solicitudes')) || {};
    const usuarios = window.usuariosComunidad || JSON.parse(localStorage.getItem('foca_usuarios')) || [];
    return usuarios.filter(u => solicitudes[u.id] === 'aceptado');
};

// RENDERIZAR LISTA DE AMIGOS EN EL PANEL DE CHAT
window.renderizarListaAmigosChat = function(filtro = '') {
    const contenedor = document.getElementById('contenedor-amigos-chat');
    if (!contenedor) return;

    let bloqueados = JSON.parse(localStorage.getItem('foca_bloqueados')) || {};
    let amigos = window.obtenerAmigosConFallback();

    amigos = amigos.filter(u => !bloqueados[String(u.id)]);

    if (filtro) {
        amigos = amigos.filter(u => 
            (u.nombre && u.nombre.toLowerCase().includes(filtro.toLowerCase())) || 
            (u.profesion && u.profesion.toLowerCase().includes(filtro.toLowerCase()))
        );
    }

    if (amigos.length === 0) {
        contenedor.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 25px; color: #fff;">
                <p style="font-size: 15px; font-weight: bold;">${filtro ? `No se encontraron chats con "${filtro}"` : '⚠️ Aún no tienes amigos disponibles en tu lista'}</p>
                <p style="font-size: 13px; opacity: 0.85;">Explora la comunidad en Noticias y envía solicitudes para chatear.</p>
            </div>
        `;
        return;
    }

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    let html = '';

    amigos.forEach(amigo => {
        let msgs = todosChats[amigo.id] || [];
        let sinLeer = msgs.filter(m => m.emisor === 'amigo' && !m.leido).length;
        const fotoAmigo = amigo.foto || FOTO_PERFIL_DEFECTO;

        html += `
            <div class="tarjeta-amigo-chat" style="padding: 18px; border-radius: 16px; text-align: center; position: relative; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-3px)'" onmouseout="this.style.transform='translateY(0)'">
                
                <button class="btn-borrar-chat-indiv" data-id-amigo="${amigo.id}" data-nombre-amigo="${amigo.nombre || 'Usuario'}" onclick="eliminarChatIndividual(${amigo.id}, '${amigo.nombre || 'Usuario'}', event)" style="position: absolute; top: 10px; right: 10px; background: rgba(220, 53, 69, 0.15); border: none; color: #dc3545; width: 30px; height: 30px; border-radius: 50%; cursor: pointer; font-size: 14px; display: flex; align-items: center; justify-content: center; z-index: 10;" title="Borrar historial de chat">
                    🗑️
                </button>

                <div style="position: relative; display: inline-block;">
                    <img src="${fotoAmigo}" style="width: 64px; height: 64px; border-radius: 50%; object-fit: cover; border: 2px solid #0066cc;">
                    <span style="position: absolute; bottom: 2px; right: 2px; width: 12px; height: 12px; background: #42b72a; border: 2px solid white; border-radius: 50%;"></span>
                    ${sinLeer > 0 ? `<span style="position: absolute; top: -2px; right: -2px; background: #ff3b30; color: white; font-size: 11px; font-weight: bold; padding: 2px 7px; border-radius: 10px; border: 2px solid white;">${sinLeer}</span>` : ''}
                </div>
                <strong style="display: block; font-size: 15px; margin-top: 10px; color: #fff;">${amigo.nombre}</strong>
                <p style="font-size: 11px; color: #0066cc; margin: 2px 0 12px 0; font-weight: 600;">${amigo.profesion || ''}</p>
                
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <button onclick="abrirConversacionChat(${amigo.id})" style="padding: 8px 12px; background: #0066cc; color: white; border: none; border-radius: 20px; font-weight: bold; font-size: 12px; cursor: pointer; transition: background 0.2s; box-shadow: 0 3px 10px rgba(0,102,204,0.25);">💬 Iniciar conversación</button>
                    <button onclick="bloqueoOReporteChat(${amigo.id})" style="padding: 6px 12px; background: rgba(220, 53, 69, 0.15); color: #dc3545; border: none; border-radius: 20px; font-weight: bold; font-size: 11px; cursor: pointer; transition: background 0.2s;">🚫 Bloquear</button>
                </div>
            </div>
        `;
    });

    contenedor.innerHTML = html;
};

// ABRIR CONVERSACIÓN CAMBIANDO LA INTERFAZ
window.abrirConversacionChat = function(idAmigo) {
    const usuarios = window.usuariosComunidad || JSON.parse(localStorage.getItem('foca_usuarios')) || [];
    const amigo = usuarios.find(u => u.id == idAmigo);
    if (!amigo) return;

    window.amigoChatActivo = amigo;

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    if (todosChats[idAmigo]) {
        todosChats[idAmigo].forEach(m => m.leido = true);
        localStorage.setItem('foca_chats', JSON.stringify(todosChats));
    }

    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }

    if (typeof window.navegarA === 'function') {
        window.navegarA('chat');
    } else if (typeof window.mostrarSeccion === 'function') {
        window.mostrarSeccion('chat');
    } else {
        const todasLasSecciones = document.querySelectorAll('main > section, .seccion-pagina, #seccion-noticias, #seccion-muro, #seccion-inicio');
        todasLasSecciones.forEach(sec => sec.style.display = 'none');
    }

    const contenedorModuloChat = document.getElementById('modulo-chat') || document.getElementById('contenedor-chat-principal');
    const secLista = document.getElementById('seccion-lista-chat');
    const secVentana = document.getElementById('seccion-ventana-chat');

    if (contenedorModuloChat) contenedorModuloChat.style.display = 'block';
    if (secLista) secLista.style.display = 'none';
    if (secVentana) secVentana.style.display = 'block';

    const fotoCabecera = document.getElementById('chat-cabecera-foto');
    const nombreCabecera = document.getElementById('chat-cabecera-nombre');
    if (fotoCabecera) fotoCabecera.src = amigo.foto || FOTO_PERFIL_DEFECTO;
    if (nombreCabecera) nombreCabecera.textContent = amigo.nombre;

    let contenedorOpcionesCabecera = document.getElementById('chat-cabecera-opciones');
    if (contenedorOpcionesCabecera) {
        contenedorOpcionesCabecera.innerHTML = `
            <button onclick="eliminarChatIndividual(${amigo.id}, '${amigo.nombre}', event)" title="Eliminar conversación" style="background: rgba(220,53,69,0.15); border: none; color: #dc3545; padding: 6px 12px; border-radius: 12px; font-size: 12px; font-weight: bold; cursor: pointer;">🗑️ Borrar chat</button>
        `;
    }

    window.renderizarMensajesChat();
    window.scrollTo({ top: 0, behavior: 'instant' });
};

// RENDERIZAR MENSAJES DEL CHAT ACTIVO
window.renderizarMensajesChat = function() {
    if (!window.amigoChatActivo) return;

    const contenedor = document.getElementById('contenedor-mensajes-chat');
    if (!contenedor) return;

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    let mensajes = todosChats[window.amigoChatActivo.id] || [];

    if (mensajes.length === 0) {
        contenedor.innerHTML = `<p style="text-align: center; font-size: 13px; margin-top: 20px; opacity: 0.8; color: #fff;">Comienza a chatear con ${window.amigoChatActivo.nombre} 👋</p>`;
        return;
    }

    let html = '';
    mensajes.forEach(msg => {
        const esMio = msg.emisor === 'yo';
        const claseBurbuja = esMio ? 'burbuja-chat-enviada' : 'burbuja-chat-recibida';
        
        html += `
            <div style="display: flex; justify-content: ${esMio ? 'flex-end' : 'flex-start'}; margin-bottom: 8px;">
                <div class="${claseBurbuja}" style="max-width: 70%; padding: 10px 14px; border-radius: 18px; font-size: 14px; line-height: 1.4; box-shadow: 0 2px 6px rgba(0,0,0,0.08); ${esMio ? 'background: #0066cc; color: white; border-bottom-right-radius: 3px;' : 'background: rgba(255,255,255,0.1); color: white; border-bottom-left-radius: 3px;'}">
                    <p style="margin: 0; word-break: break-word;">${msg.texto}</p>
                    <span style="font-size: 9px; opacity: 0.75; display: block; text-align: right; margin-top: 4px;">${msg.fecha}</span>
                </div>
            </div>
        `;
    });

    contenedor.innerHTML = html;
    contenedor.scrollTop = contenedor.scrollHeight;
};

// ENVIAR MENSAJE Y RECIBIR RESPUESTA AUTOMÁTICA SIMULADA
window.enviarMensajeChat = function() {
    const input = document.getElementById('input-mensaje-chat');
    if (!input || !window.amigoChatActivo) return;

    const texto = input.value.trim();
    if (!texto) return;

    const idAmigoReceptor = window.amigoChatActivo.id;

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    if (!todosChats[idAmigoReceptor]) {
        todosChats[idAmigoReceptor] = [];
    }

    const nuevoMensaje = {
        id: Date.now(),
        emisor: 'yo',
        texto: texto,
        fecha: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        leido: true
    };

    todosChats[idAmigoReceptor].push(nuevoMensaje);
    localStorage.setItem('foca_chats', JSON.stringify(todosChats));

    input.value = '';
    window.renderizarMensajesChat();

    setTimeout(() => {
        let chatsActualizados = JSON.parse(localStorage.getItem('foca_chats')) || {};
        if (!chatsActualizados[idAmigoReceptor]) {
            chatsActualizados[idAmigoReceptor] = [];
        }

        const secVentana = document.getElementById('seccion-ventana-chat');
        const estaViendoAEsteAmigo = (
            secVentana && 
            secVentana.style.display === 'block' && 
            window.amigoChatActivo && 
            window.amigoChatActivo.id === idAmigoReceptor
        );

        chatsActualizados[idAmigoReceptor].push({
            id: Date.now(),
            emisor: 'amigo',
            texto: `¡Hola! Gracias por tu mensaje: "${texto}". Ahora mismo estoy un poco ocupado, ¡hablamos en un rato! 😊`,
            fecha: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
            leido: estaViendoAEsteAmigo
        });

        localStorage.setItem('foca_chats', JSON.stringify(chatsActualizados));

        if (estaViendoAEsteAmigo) {
            window.renderizarMensajesChat();
        }

        if (typeof window.actualizarBurbujasFlotantes === 'function') {
            window.actualizarBurbujasFlotantes();
        }

        if (typeof window.renderizarListaAmigosChat === 'function') {
            const secLista = document.getElementById('seccion-lista-chat');
            if (secLista && secLista.style.display === 'block') {
                window.renderizarListaAmigosChat();
            }
        }
    }, 2500);
};

// RENDERIZAR BURBUJAS FLOTANTES (CHAT HEADS)
window.actualizarBurbujasFlotantes = function() {
    const contenedor = document.getElementById('contenedor-burbujas-chat');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    let pendientes = [];
    const usuarios = window.usuariosComunidad || JSON.parse(localStorage.getItem('foca_usuarios')) || [];

    Object.keys(todosChats).forEach(idAmigo => {
        let msgs = todosChats[idAmigo] || [];
        let sinLeer = msgs.filter(m => m.emisor === 'amigo' && !m.leido);

        if (sinLeer.length > 0) {
            let amigo = usuarios.find(u => u.id == idAmigo);
            if (amigo) {
                let ultimoMsg = msgs[msgs.length - 1];
                pendientes.push({
                    amigo: amigo,
                    totalSinLeer: sinLeer.length,
                    timestamp: ultimoMsg ? ultimoMsg.id : 0
                });
            }
        }
    });

    pendientes.sort((a, b) => b.timestamp - a.timestamp);

    let visibles = pendientes.slice(0, 3);
    let extra = pendientes.length - 3;

    if (extra > 0) {
        const divMas = document.createElement('div');
        divMas.className = 'burbuja-amigo-flotante burbuja-mas-chats';
        divMas.innerHTML = `+${extra}`;
        divMas.title = `Tienes ${extra} conversaciones más sin leer`;
        divMas.onclick = (e) => {
            e.stopPropagation();
            const secLista = document.getElementById('seccion-lista-chat');
            const secVentana = document.getElementById('seccion-ventana-chat');
            if (secLista) secLista.style.display = 'block';
            if (secVentana) secVentana.style.display = 'none';
        };
        contenedor.appendChild(divMas);
    }

    visibles.forEach(item => {
        const div = document.createElement('div');
        div.className = 'burbuja-amigo-flotante';
        div.title = `Abrir chat con ${item.amigo.nombre}`;
        div.innerHTML = `
            <img src="${item.amigo.foto || FOTO_PERFIL_DEFECTO}" alt="${item.amigo.nombre}">
            <span class="badge-burbuja-chat">${item.totalSinLeer}</span>
        `;
        
        div.onclick = (e) => {
            e.stopPropagation();
            window.abrirConversacionChat(item.amigo.id);
        };

        contenedor.appendChild(div);
    });
};

// BLOQUEAR O REPORTAR USUARIO EN CHAT
window.bloqueoOReporteChat = function(idAmigo) {
    const usuarios = window.usuariosComunidad || JSON.parse(localStorage.getItem('foca_usuarios')) || [];
    const usuario = usuarios.find(u => u.id == idAmigo);
    const nombre = usuario ? usuario.nombre : 'este usuario';

    if (!confirm(`¿Quieres bloquear a ${nombre}? Se ocultará de tu lista de chats.`)) return;

    let bloqueados = JSON.parse(localStorage.getItem('foca_bloqueados')) || {};
    bloqueados[String(idAmigo)] = true;
    localStorage.setItem('foca_bloqueados', JSON.stringify(bloqueados));

    alert(`🚫 Has bloqueado a ${nombre}. Ya no aparecerá en tus chats.`);

    if (typeof window.renderizarListaAmigosChat === 'function') {
        window.renderizarListaAmigosChat();
    }
    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }
};

// CERRAR CHAT TOTALMENTE
window.cerrarChatTotalmente = function() {
    const secListaChat = document.getElementById('seccion-lista-chat');
    const secVentanaChat = document.getElementById('seccion-ventana-chat');
    const btnFlotanteChat = document.getElementById('btn-flotante-chat');

    if (secListaChat) secListaChat.style.display = 'none';
    if (secVentanaChat) secVentanaChat.style.display = 'none';

    if (btnFlotanteChat) {
        btnFlotanteChat.textContent = '💬 Iniciar chat';
        btnFlotanteChat.style.background = 'rgba(0, 102, 204, 0.85)';
    }
    window.amigoChatActivo = null;
    
    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }
};

// Inicializador automático al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }
});

// ==========================================
// 2. LÓGICA PRINCIPAL (DOM LOADED)
// ==========================================

document.addEventListener('DOMContentLoaded', () => {

    if (typeof window.actualizarBadgeAdmin === 'function') window.actualizarBadgeAdmin();

    const fondoGuardado = localStorage.getItem('foca_fondo');
    if (fondoGuardado) {
        document.body.style.backgroundImage = fondoGuardado;
        document.body.style.backgroundSize = 'cover';
        document.body.style.backgroundPosition = 'center';
        document.body.style.backgroundAttachment = 'fixed';
    }

    if (localStorage.getItem('foca_modo_oscuro') === 'activado') {
        document.body.classList.add('modo-oscuro');
    }

    const elNombre = document.getElementById('nombre-usuario');
    const elProfesion = document.getElementById('profesion-usuario');
    const elUbicacion = document.getElementById('ubicacion-usuario');
    const elFoto = document.getElementById('foto-usuario');
    const fotoMini = document.getElementById('foto-mini-creador');

    function renderizarPerfil() {
        const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' 
            ? window.obtenerPerfilActivo() 
            : (JSON.parse(localStorage.getItem('foca_perfil')) || { nombre: 'Usuario FOCA' });

        if (elNombre) elNombre.textContent = perfilGuardado.nombre;
        if (elProfesion) elProfesion.textContent = perfilGuardado.profesion || '💻 Desarrollador Web';
        if (elUbicacion) elUbicacion.textContent = perfilGuardado.ubicacion || '📍 Alicante, España';
        if (elFoto) elFoto.src = perfilGuardado.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '');
        if (fotoMini) fotoMini.src = perfilGuardado.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '');

        const tarjetaPerfil = document.querySelector('.tarjeta-perfil');
        if (tarjetaPerfil) {
            tarjetaPerfil.style.opacity = '1';
        }
    }
    renderizarPerfil();

    const modalInfo = document.getElementById('modal-info');
    const infoTitulo = document.getElementById('info-titulo');
    const infoCuerpo = document.getElementById('info-cuerpo');

    function mostrarModalInfo(titulo, contenidoHTML) {
        if (infoTitulo) infoTitulo.textContent = titulo;
        if (infoCuerpo) {
            infoCuerpo.innerHTML = contenidoHTML;
            infoCuerpo.style.color = 'var(--texto-principal, inherit)';
        }
        if (modalInfo) {
            modalInfo.style.display = 'flex';
            modalInfo.style.color = 'var(--texto-principal, inherit)';
        }
        
        const menuAjustes = document.getElementById('menu-desplegable-ajustes');
        if (menuAjustes) menuAjustes.style.display = 'none';
    }

    window.mostrarModalInfoGlobal = mostrarModalInfo;

    const btnFoca = document.getElementById('btn-notificaciones-foca');
    let menuNotifs = document.getElementById('menu-desplegable-notificaciones');

    if (!menuNotifs && btnFoca) {
        menuNotifs = document.createElement('div');
        menuNotifs.id = 'menu-desplegable-notificaciones';
        menuNotifs.className = 'menu-notificaciones';
        btnFoca.appendChild(menuNotifs);
    }

    window.marcarYAbrirNotificacion = function(idNotif, idPost) {
        let notifs = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
        let notif = notifs.find(n => n.id == idNotif);
        if (notif) {
            notif.leida = true;
            localStorage.setItem('foca_notificaciones', JSON.stringify(notifs));
        }

        if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
        if (typeof window.renderizarPanelNotificaciones === 'function') window.renderizarPanelNotificaciones();

        if (idPost && typeof window.abrirVisorImagen === 'function') {
            window.abrirVisorImagen(idPost);
        }
    };

window.renderizarPanelNotificaciones = function() {
    const contenedor = document.getElementById('panel-notificaciones-foca');
    if (!contenedor) return;

    // Intentar obtener notificaciones guardadas
    let notificaciones = [];
    try {
        const raw = localStorage.getItem('foca_notificaciones');
        notificaciones = raw ? JSON.parse(raw) : [];
    } catch (e) {
        notificaciones = [];
    }

    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }

    // SI NO HAY NOTIFICACIONES: Muestra un mensaje claro
    if (!Array.isArray(notificaciones) || notificaciones.length === 0) {
        contenedor.innerHTML = `
            <div style="padding: 20px 12px; text-align: center; color: #ffffff;">
                <p style="margin: 0; font-size: 13px; opacity: 0.8; font-weight: 500;">🔔 No tienes notificaciones por el momento.</p>
            </div>
        `;
        return;
    }

    // SI HAY NOTIFICACIONES: Renderiza cada una con su texto
    let html = '';
    notificaciones.forEach(n => {
        if (!n) return;
        const fondo = n.leida ? 'transparent' : 'rgba(0, 102, 204, 0.18)';
        const textoCompleto = n.texto || (n.mensaje ? `<strong>${n.usuarioOrigen || 'Usuario'}</strong> ${n.mensaje}` : 'Nueva notificación recibida');
        const idPostValido = n.postId || n.idPost || null;

        html += `
            <div onclick="marcarYAbrirNotificacion(${n.id || 0}, ${idPostValido})" 
                 style="display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.1); background: ${fondo}; cursor: pointer; border-radius: 8px; margin-bottom: 4px;">
                <div style="flex: 1; text-align: left;">
                    <p style="margin: 0; font-size: 13px; line-height: 1.3; color: #ffffff;">${textoCompleto}</p>
                    <span style="font-size: 10px; opacity: 0.6; display: block; margin-top: 2px;">${n.fecha ? n.fecha : 'Reciente'}</span>
                </div>
                ${!n.leida ? '<span style="width: 8px; height: 8px; background: #0066cc; border-radius: 50%; display: inline-block;"></span>' : ''}
            </div>
        `;
    });

    contenedor.innerHTML = html;
};
// ------------------------------------------
    // CENTRO DE AYUDA Y SOPORTE
    // ------------------------------------------
    const btnAyuda = document.getElementById('btn-ayuda');
    if (btnAyuda) {
        btnAyuda.addEventListener('click', () => {
            mostrarModalInfo(
                '❓ Centro de Ayuda y Guía de Uso',
                `<div style="text-align: left; line-height: 1.6; max-height: 70vh; overflow-y: auto;">
                    <p><strong>🏠 Inicio & Muro:</strong> Crea publicaciones con imágenes o vídeo. Utiliza el botón 🔁 <strong>Recomendar</strong> para citar un post añadiendo tu propio pensamiento.</p>
                    <p><strong>📰 Noticias & Comunidad:</strong> Encuentra usuarios e interactúa con sus publicaciones o perfiles.</p>
                    <p><strong>💬 Chat Privado:</strong> Inicia conversaciones con tus amigos. Puedes borrar el historial de un contacto específico tocando el icono 🗑️ en su tarjeta de chat.</p>
                    <p><strong>🔔 Notificaciones:</strong> Revisa interacciones en tiempo real. Si la notificación es de un post de solo texto, se desplegará una tarjeta modal dedicada.</p>
                    <p><strong>🚨 Moderación:</strong> Reporta comentarios o publicaciones usando el menú de tres puntos (···) para revisión del administrador.</p>
                    
                    <hr style="margin: 15px 0; border: 0; border-top: 1px solid rgba(255,255,255,0.2);">
                    
                    <div style="background: rgba(220, 53, 69, 0.1); padding: 12px; border-radius: 10px; border-left: 3px solid #dc3545;">
                        <strong style="color: #dc3545; display: block; margin-bottom: 5px;">🛠️ ¿Experimentas un problema técnico en la app?</strong>
                        <p style="font-size: 13px; margin: 0 0 10px 0; opacity: 0.85;">Envía un informe directo a nuestro equipo de soporte técnico:</p>
                        
                        <textarea id="texto-reporte-ayuda-input" rows="3" placeholder="Escribe aquí el fallo o tu consulta..." style="width: 100%; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; padding: 8px; color: #fff; font-size: 13px; font-family: inherit; resize: none; box-sizing: border-box; margin-bottom: 8px; outline: none;"></textarea>
                        
                        <button onclick="enviarReporteProblema()" style="width: 100%; padding: 10px; background: #dc3545; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">
                            🚨 Reportar un problema o error técnico
                        </button>
                    </div>
                 </div>`
            );
        });
    }

window.enviarReporteProblema = function(textoDirecto = null) {
    let detalle = (typeof textoDirecto === 'string') ? textoDirecto : null;

    if (!detalle || detalle.trim() === '') {
        const inputHTML = document.getElementById('texto-reporte-ayuda-input') || 
                          document.getElementById('texto-reporte-tecnico') || 
                          document.getElementById('input-reporte-problema');
        if (inputHTML) {
            detalle = inputHTML.value;
        }
    }

    if (!detalle || detalle.trim() === '') {
        alert("⚠️ Por favor escribe una descripción del problema antes de enviar.");
        return;
    }

    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    let perfil = typeof window.obtenerPerfilActivo === 'function' 
        ? window.obtenerPerfilActivo() 
        : (JSON.parse(localStorage.getItem('foca_perfil')) || { nombre: 'Usuario FOCA' });

    reportes.unshift({
        idReporte: Date.now(),
        idUsuario: perfil.id || Date.now(),
        usuario: perfil.nombre || 'Usuario FOCA',
        texto: detalle.trim(),
        estado: 'en_proceso',
        fecha: typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString()
    });

    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    const inputHTML = document.getElementById('texto-reporte-ayuda-input') || 
                      document.getElementById('texto-reporte-tecnico') || 
                      document.getElementById('input-reporte-problema');
    if (inputHTML) inputHTML.value = '';

    const modalAyuda = document.getElementById('modal-centro-ayuda-foca') || document.getElementById('modal-info');
    if (modalAyuda) modalAyuda.style.display = 'none';

    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }

    if (typeof mostrarModalInfo === 'function') {
        mostrarModalInfo(
            '✅ Reporte Recibido',
            '<p style="text-align: center; padding: 10px;">¡Gracias por tu colaboración! Tu informe ha sido enviado con éxito al panel de soporte técnico.</p>'
        );
    } else {
        alert("✅ ¡Gracias por tu reporte! El equipo de soporte técnico revisará el problema.");
    }
};

window.enviarReporteCentroAyuda = window.enviarReporteProblema;
    // ------------------------------------------
    // POLÍTICAS LEGALES Y TÉRMINOS DE SERVICIO
    // ------------------------------------------
    const btnPoliticas = document.getElementById('btn-politicas');
    if (btnPoliticas) {
        btnPoliticas.addEventListener('click', () => {
            mostrarModalInfo(
                '⚖️ Términos de Servicio y Políticas de Privacidad',
                `<div style="text-align: left; line-height: 1.6; font-size: 13px; max-height: 70vh; overflow-y: auto;">
                    <p style="font-size: 11px; opacity: 0.6; margin-bottom: 12px;">Última actualización: Agosto 2026</p>
                    
                    <p><strong>1. Exención de Responsabilidad:</strong> FOCA opera como una plataforma de intermediación técnica. Todo contenido publicado es responsabilidad directa y exclusiva del usuario creador.</p>
                    
                    <p><strong>2. Conducta y Tolerancia Cero:</strong> Queda prohibido el acoso, discurso de odio, spam y la infracción de derechos de autor. La administración se reserva el derecho de eliminar contenido y sancionar cuentas de 1 a 30 días o permanentemente.</p>
                    
                    <p><strong>3. Propiedad Intelectual:</strong> Mantienes los derechos sobre tus publicaciones, concediendo a FOCA una licencia no exclusiva para alojarlas y distribuirlas en la plataforma.</p>
                    
                    <p><strong>4. Control de Datos:</strong> Tus datos personales de sesión no son vendidos ni transferidos a terceros. Puedes solicitar el borrado de tu cuenta o vaciar tus datos en cualquier momento.</p>
                 </div>`
            );
        });
    }

    // ------------------------------------------
    // MANTENIMIENTO Y VACIADO
    // ------------------------------------------
    const btnVaciarNotifs = document.getElementById('btn-vaciar-notificaciones');
    if (btnVaciarNotifs) {
        btnVaciarNotifs.addEventListener('click', () => {
            if (confirm('¿Quieres borrar todas las notificaciones recibidas?')) {
                localStorage.setItem('foca_notificaciones', JSON.stringify([]));
                if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
                if (typeof window.renderizarNotificaciones === 'function') window.renderizarNotificaciones();
                alert('🔔 Se han vaciado todas tus notificaciones.');
            }
        });
    }

    const btnBorrarChats = document.getElementById('btn-borrar-historial-chat');
    if (btnBorrarChats) {
        btnBorrarChats.addEventListener('click', () => {
            if (confirm('⚠️ ¿Deseas borrar todo el historial general de conversaciones del chat?\n\nTu perfil, muro y fotos se mantendrán intactos.')) {
                localStorage.removeItem('foca_chats');
                alert('🗑️ El historial de chats ha sido eliminado por completo.');
                if (typeof window.cerrarChatTotalmente === 'function') {
                    window.cerrarChatTotalmente();
                }
            }
        });
    }

    // ------------------------------------------
    // BORRADO DE CUENTA Y DATOS LOCALES
    // ------------------------------------------
    const btnEliminarCuenta = document.getElementById('btn-eliminar-cuenta');
    if (btnEliminarCuenta) {
        btnEliminarCuenta.addEventListener('click', () => {
            const confirmar = confirm(
                '⚠️ ¿Estás seguro de que deseas eliminar tu perfil y borrar todos tus datos?\n\n' +
                'Esta acción borrará tus publicaciones, fotos, mensajes y configuraciones de este dispositivo de forma irreversible.'
            );

            if (confirmar) {
                localStorage.clear();
                alert('👋 Tu perfil y tus datos locales han sido eliminados correctamente.');
                window.location.reload();
            }
        });
    }

    // ==========================================
    // EVENTOS DEL BOTÓN FLOTANTE Y VISTAS DE CHAT
    // ==========================================
    const btnFlotanteChat = document.getElementById('btn-flotante-chat');
    const secListaChat = document.getElementById('seccion-lista-chat');
    const secVentanaChat = document.getElementById('seccion-ventana-chat');
    const secInicio = document.getElementById('seccion-inicio');
    const secNoticias = document.getElementById('seccion-noticias');
    const btnVolverLista = document.getElementById('btn-volver-lista-chat');
    const btnCerrarVentana = document.getElementById('btn-cerrar-ventana-chat');
    const btnEnviarMsg = document.getElementById('btn-enviar-mensaje-chat');
    const inputMsg = document.getElementById('input-mensaje-chat');
    const inputBuscadorChats = document.getElementById('input-buscador-chats');

    if (btnFlotanteChat) {
        btnFlotanteChat.addEventListener('click', () => {
            const estaAbierto = (secListaChat && secListaChat.style.display === 'block') || (secVentanaChat && secVentanaChat.style.display === 'block');

            if (estaAbierto) {
                if (typeof window.cerrarChatTotalmente === 'function') window.cerrarChatTotalmente();
                if (secInicio) secInicio.style.display = 'block';
            } else {
                if (secInicio) secInicio.style.display = 'none';
                if (secNoticias) secNoticias.style.display = 'none';
                if (secListaChat) secListaChat.style.display = 'block';

                btnFlotanteChat.textContent = '✖️ Cerrar chat';
                btnFlotanteChat.style.background = '#dc3545';
                if (typeof window.renderizarListaAmigosChat === 'function') window.renderizarListaAmigosChat();
            }
        });
    }

    if (inputBuscadorChats) {
        inputBuscadorChats.addEventListener('input', (e) => {
            if (typeof window.renderizarListaAmigosChat === 'function') {
                window.renderizarListaAmigosChat(e.target.value.trim());
            }
        });
    }

    if (btnVolverLista) {
        btnVolverLista.addEventListener('click', () => {
            if (secVentanaChat) secVentanaChat.style.display = 'none';
            if (secListaChat) secListaChat.style.display = 'block';
            window.amigoChatActivo = null;
            if (typeof window.renderizarListaAmigosChat === 'function') window.renderizarListaAmigosChat();
        });
    }

    if (btnCerrarVentana) {
        btnCerrarVentana.addEventListener('click', () => {
            if (typeof window.cerrarChatTotalmente === 'function') window.cerrarChatTotalmente();
            if (secInicio) secInicio.style.display = 'block';
        });
    }

    if (btnEnviarMsg) {
        btnEnviarMsg.addEventListener('click', () => {
            if (typeof window.enviarMensajeChat === 'function') window.enviarMensajeChat();
        });
    }

    if (inputMsg) {
        inputMsg.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                if (typeof window.enviarMensajeChat === 'function') window.enviarMensajeChat();
            }
        });
    }

    const btnEditarPerfil = document.getElementById('btn-editar-perfil');
    if (btnEditarPerfil) {
        btnEditarPerfil.addEventListener('click', () => {
            const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
            mostrarModalInfo(
                '✏️ Editar Información de Perfil',
                `<form id="form-editar-perfil" style="display: flex; flex-direction: column; gap: 12px;">
                    <label style="font-size: 12px; font-weight: bold;">Nombre Completo:</label>
                    <input type="text" id="edit-nombre" value="${perfilGuardado.nombre || ''}" style="padding: 8px; border-radius: 6px; border: 1px solid #ccc;">
                    
                    <label style="font-size: 12px; font-weight: bold;">Profesión / Ocupación:</label>
                    <input type="text" id="edit-profesion" value="${perfilGuardado.profesion || ''}" style="padding: 8px; border-radius: 6px; border: 1px solid #ccc;">
                    
                    <label style="font-size: 12px; font-weight: bold;">Ubicación:</label>
                    <input type="text" id="edit-ubicacion" value="${perfilGuardado.ubicacion || ''}" style="padding: 8px; border-radius: 6px; border: 1px solid #ccc;">
                    
                    <button type="button" onclick="guardarCambiosPerfil()" style="padding: 10px; background: #0066cc; color: #fff; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; margin-top: 8px;">Guardar Cambios</button>
                </form>`
            );
        });
    }

    const inputSubirAlbum = document.getElementById('input-subir-foto-album');

    window.usarFotoAlbumComoPerfil = function(urlFoto) {
        if (!confirm("¿Quieres establecer esta imagen como tu nueva foto de perfil?")) return;

        let perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
        perfilGuardado.foto = urlFoto;
        
        localStorage.setItem('foca_perfil', JSON.stringify(perfilGuardado));
        if (localStorage.getItem('foca_usuario_activo')) {
            let usActivo = JSON.parse(localStorage.getItem('foca_usuario_activo'));
            usActivo.foto = urlFoto;
            localStorage.setItem('foca_usuario_activo', JSON.stringify(usActivo));
        }

        const fechaHoraFinal = typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString();
        const idUnico = Date.now();

        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        posts.unshift({
            id: idUnico,
            nombreUsuario: perfilGuardado.nombre,
            fotoUsuario: urlFoto,
            subtitulo: 'ha cambiado su foto de perfil',
            texto: '',
            archivos: [{ media: urlFoto, tipoMedia: 'imagen' }],
            media: urlFoto,
            tipoMedia: 'imagen',
            fecha: fechaHoraFinal,
            likes: 0,
            dislikes: 0,
            miVoto: null,
            comentarios: []
        });
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

        renderizarPerfil();

        if (typeof window.actualizarVistaEnVivo === 'function') {
            window.actualizarVistaEnVivo();
        }

        alert("✅ ¡Foto de perfil actualizada correctamente!");
    };

    function renderizarAlbumPerfil() {
        let fotosAlbum = JSON.parse(localStorage.getItem('foca_album')) || [];
        const mosaicoAlbum = document.getElementById('mosaico-album-perfil');
        const contadorAlbum = document.getElementById('contador-fotos-album');
        const btnVerMas = document.getElementById('btn-ver-mas-fotos');

        if (!mosaicoAlbum) return;
        if (contadorAlbum) contadorAlbum.textContent = fotosAlbum.length;

        if (fotosAlbum.length === 0) {
            mosaicoAlbum.innerHTML = `<p class="album-vacio-texto" style="color: #ccc; font-size: 13px;">No hay fotos en tu álbum.</p>`;
            if (btnVerMas) btnVerMas.style.display = 'none';
            return;
        }

        const fotosMosaico = fotosAlbum.slice(0, 4);
        let htmlMosaico = '';

        fotosMosaico.forEach((item) => {
            htmlMosaico += `
                <div class="item-foto-mosaico" onclick="abrirVisorImagen(${item.id}, true)" title="Ampliar foto (${item.fechaHora})" style="cursor: pointer;">
                    <img src="${item.url}" alt="${item.descripcion}">
                </div>
            `;
        });

        mosaicoAlbum.innerHTML = htmlMosaico;

        if (btnVerMas) {
            btnVerMas.style.display = 'block';
            btnVerMas.textContent = `🔍 Ver galería (${fotosAlbum.length})`;
        }
    }

    function guardarEnAlbumFotos(idUnico, urlBase64, descripcionTexto, fechaHoraTexto) {
        let fotosAlbum = JSON.parse(localStorage.getItem('foca_album')) || [];
        fotosAlbum.unshift({
            id: idUnico,
            url: urlBase64,
            descripcion: descripcionTexto || 'Foto añadida al álbum',
            fechaHora: fechaHoraTexto
        });
        localStorage.setItem('foca_album', JSON.stringify(fotosAlbum));
    }

    if (inputSubirAlbum) {
        inputSubirAlbum.addEventListener('change', (e) => {
            const archivo = e.target.files[0];
            if (!archivo) return;

            const descripcion = prompt('Escribe un pie de foto para esta imagen:');
            if (descripcion === null) return;

            const lector = new FileReader();
            lector.onload = function (evento) {
                const fotoBase64 = evento.target.result;
                const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
                const fechaHoraFinal = typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString();
                const idUnico = Date.now();

                guardarEnAlbumFotos(idUnico, fotoBase64, descripcion.trim(), fechaHoraFinal);

                let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
                posts.unshift({
                    id: idUnico,
                    nombreUsuario: perfilGuardado.nombre,
                    fotoUsuario: perfilGuardado.foto,
                    subtitulo: 'añadió una nueva foto a su álbum 📸',
                    texto: descripcion.trim(),
                    archivos: [{ media: fotoBase64, tipoMedia: 'imagen' }],
                    media: fotoBase64,
                    tipoMedia: 'imagen',
                    fecha: fechaHoraFinal,
                    likes: 0,
                    dislikes: 0,
                    miVoto: null,
                    comentarios: []
                });
                localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

                if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
                renderizarAlbumPerfil();
            };
            lector.readAsDataURL(archivo);
        });
    }

    const btnVerMas = document.getElementById('btn-ver-mas-fotos');
    if (btnVerMas) {
        btnVerMas.addEventListener('click', () => {
            let fotosAlbum = JSON.parse(localStorage.getItem('foca_album')) || [];
            let htmlGaleria = `<div class="grid-galeria-completa">`;
            fotosAlbum.forEach(foto => {
                htmlGaleria += `
                    <div class="tarjeta-foto-galeria" style="position: relative; margin-bottom: 12px;">
                        <img src="${foto.url}" onclick="abrirVisorImagen(${foto.id}, true)" style="cursor: pointer; width: 100%; border-radius: 8px;">
                        <div class="info-foto-galeria" style="padding: 6px 0;">
                            <strong>${foto.descripcion}</strong>
                            <p style="margin: 2px 0 6px 0; opacity: 0.7; font-size: 10px;">📅 ${foto.fechaHora}</p>
                            <button onclick="usarFotoAlbumComoPerfil('${foto.url}')" style="background: #0066cc; color: white; border: none; padding: 6px 10px; border-radius: 6px; font-size: 11px; font-weight: bold; cursor: pointer;">👤 Usar como perfil</button>
                        </div>
                    </div>
                `;
            });
            htmlGaleria += `</div>`;

            mostrarModalInfo('🖼️ Galería Completa de Fotos', htmlGaleria);
        });
    }

    renderizarAlbumPerfil();

// ==========================================
// GESTIÓN DE FOTO DE PERFIL (MENÚ + CARGA)
// ==========================================

// ==========================================
// MENÚ MODAL CON SOPORTE MODO OSCURO AUTOMÁTICO
// ==========================================
window.abrirOpcionesFotoPerfil = function(evento) {
    if (evento) evento.stopPropagation();

    const menuPrevio = document.getElementById('menu-opciones-foto');
    if (menuPrevio) menuPrevio.remove();

    // Detección de Modo Oscuro activo en la app
    const esModoOscuro = document.body.classList.contains('modo-oscuro') || document.body.classList.contains('dark-mode');

    // Paleta de colores adaptable
    const fondoTarjeta = esModoOscuro ? '#242526' : 'var(--bg-card, #ffffff)';
    const colorTexto = esModoOscuro ? '#e4e6eb' : 'var(--text-main, #333333)';
    const colorBordeCancelar = esModoOscuro ? '#3a3b3c' : 'rgba(0, 0, 0, 0.08)';
    const colorCancelar = esModoOscuro ? '#b0b3b8' : '#777777';
    const bordeTarjeta = esModoOscuro ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.05)';

    const menu = document.createElement('div');
    menu.id = 'menu-opciones-foto';
    menu.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
        display: flex; align-items: center; justify-content: center;
        z-index: 10000;
    `;

    menu.innerHTML = `
        <div style="
            background: ${fondoTarjeta};
            color: ${colorTexto};
            border-radius: 16px;
            padding: 18px 16px;
            width: 85%;
            max-width: 320px;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
            border: ${bordeTarjeta};
            display: flex; flex-direction: column; gap: 8px;
            text-align: center;
        ">
            <h3 style="margin: 4px 0 12px 0; font-size: 16px; opacity: 0.9; color: ${colorTexto};">Foto de Perfil</h3>
            
            <button onclick="opcionVerFotoPerfil()" style="padding: 12px; border: none; border-radius: 10px; background: ${esModoOscuro ? 'rgba(0,102,204,0.25)' : 'rgba(0,102,204,0.1)'}; color: ${esModoOscuro ? '#4da6ff' : '#0066cc'}; font-weight: bold; cursor: pointer; font-size: 15px;">🔍 Ver foto</button>
            <button onclick="opcionCambiarFotoPerfil()" style="padding: 12px; border: none; border-radius: 10px; background: ${esModoOscuro ? 'rgba(40,167,69,0.25)' : 'rgba(40,167,69,0.1)'}; color: ${esModoOscuro ? '#4cd964' : '#28a745'}; font-weight: bold; cursor: pointer; font-size: 15px;">📷 Cambiar foto</button>
            <button onclick="opcionQuitarFotoPerfil()" style="padding: 12px; border: none; border-radius: 10px; background: ${esModoOscuro ? 'rgba(220,53,69,0.25)' : 'rgba(220,53,69,0.1)'}; color: ${esModoOscuro ? '#ff5b5b' : '#dc3545'}; font-weight: bold; cursor: pointer; font-size: 15px;">🗑️ Quitar foto</button>
            
            <button onclick="cerrarMenuFotoPerfil()" style="padding: 10px; border: none; border-top: 1px solid ${colorBordeCancelar}; background: transparent; color: ${colorCancelar}; margin-top: 6px; cursor: pointer; font-size: 14px;">Cancelar</button>
        </div>
    `;

    menu.addEventListener('click', (e) => {
        if (e.target === menu) cerrarMenuFotoPerfil();
    });

    document.body.appendChild(menu);
};

window.cerrarMenuFotoPerfil = function() {
    const menu = document.getElementById('menu-opciones-foto');
    if (menu) menu.remove();
};

// Acciones de las 3 opciones
window.opcionVerFotoPerfil = function() {
    const imgElement = document.getElementById('foto-usuario');
    const fotoSrc = imgElement ? imgElement.src : '';
    cerrarMenuFotoPerfil();
    if (typeof ampliarFotoPerfil === 'function' && fotoSrc) {
        ampliarFotoPerfil(fotoSrc, 'Foto de perfil');
    }
};

window.opcionCambiarFotoPerfil = function() {
    cerrarMenuFotoPerfil();
    const input = document.getElementById('input-cambiar-foto-perfil');
    if (input) input.click();
};

window.opcionQuitarFotoPerfil = function() {
    cerrarMenuFotoPerfil();
    let perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
    const fotoDefecto = typeof FOTO_PERFIL_DEFECTO !== 'undefined' 
        ? FOTO_PERFIL_DEFECTO 
        : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300';

    perfilGuardado.foto = fotoDefecto;
    localStorage.setItem('foca_perfil', JSON.stringify(perfilGuardado));

    if (typeof renderizarPerfil === 'function') renderizarPerfil();
    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();

    if (typeof window.mostrarToastFoca === 'function') {
        window.mostrarToastFoca('🗑️ Foto restaurada por defecto', 'eliminar');
    }
};

// ==========================================
// 1. GESTIÓN DE FOTO DE PERFIL
// ==========================================
document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'input-cambiar-foto-perfil') {
        if (e.target.files && e.target.files[0]) {
            const lector = new FileReader();
            lector.onload = function (evento) {
                const nuevaFotoBase64 = evento.target.result;
                const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
                perfilGuardado.foto = nuevaFotoBase64;
                localStorage.setItem('foca_perfil', JSON.stringify(perfilGuardado));

                const fechaHoraFinal = typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString();
                const idUnico = Date.now();

                if (typeof guardarEnAlbumFotos === 'function') {
                    guardarEnAlbumFotos(idUnico, nuevaFotoBase64, 'Nueva foto de perfil', fechaHoraFinal);
                }

                let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
                posts.unshift({
                    id: idUnico,
                    nombreUsuario: perfilGuardado.nombre || 'Usuario',
                    fotoUsuario: nuevaFotoBase64,
                    subtitulo: 'ha cambiado su foto de perfil',
                    texto: '',
                    archivos: [{ media: nuevaFotoBase64, tipoMedia: 'imagen' }],
                    media: nuevaFotoBase64,
                    tipoMedia: 'imagen',
                    fecha: fechaHoraFinal,
                    likes: 0,
                    dislikes: 0,
                    miVoto: null,
                    comentarios: []
                });
                localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

                if (typeof renderizarPerfil === 'function') renderizarPerfil();
                if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();

                if (typeof window.mostrarToastFoca === 'function') {
                    window.mostrarToastFoca('📸 ¡Foto de perfil actualizada!');
                }

                e.target.value = '';
            };
            lector.readAsDataURL(e.target.files[0]);
        }
    }
});

// ==========================================
// 2. NAVEGACIÓN Y MENÚS
// ==========================================
const btnNoticias = document.getElementById('btn-noticias');
if (btnNoticias) {
    btnNoticias.addEventListener('click', () => {
        const secInicio = document.getElementById('seccion-inicio');
        const secNoticias = document.getElementById('seccion-noticias');

        if (typeof window.cerrarChatTotalmente === 'function') window.cerrarChatTotalmente();

        if (secNoticias && secInicio) {
            const estaOculta = window.getComputedStyle(secNoticias).display === 'none';

            if (estaOculta) {
                secInicio.style.display = 'none';
                secNoticias.style.display = 'block';
                btnNoticias.textContent = '🏠 Inicio';
                if (typeof window.renderizarTarjetasUsuarios === 'function') window.renderizarTarjetasUsuarios();
            } else {
                secNoticias.style.display = 'none';
                secInicio.style.display = 'block';
                btnNoticias.textContent = '📰 Noticias';
            }
        }
    });
}

const btnAjustes = document.getElementById('btn-ajustes');
const menuAjustes = document.getElementById('menu-desplegable-ajustes');
if (btnAjustes && menuAjustes) {
    btnAjustes.addEventListener('click', (evento) => {
        evento.stopPropagation();
        menuAjustes.style.display = (menuAjustes.style.display === 'block') ? 'none' : 'block';
    });

    document.addEventListener('click', (evento) => {
        if (menuAjustes.style.display === 'block' && !menuAjustes.contains(evento.target)) {
            menuAjustes.style.display = 'none';
        }
    });
}

// ==========================================
// 3. MANEJO SEGURO DE MODAL DE INFORMACIÓN
// ==========================================
const btnCerrarInfo = document.getElementById('btn-cerrar-info');
if (btnCerrarInfo) {
    btnCerrarInfo.addEventListener('click', () => {
        const modalRef = document.getElementById('modal-info');
        if (modalRef) modalRef.style.display = 'none';
    });
}

window.addEventListener('click', (evento) => {
    const modalRef = document.getElementById('modal-info');
    if (modalRef && evento.target === modalRef) {
        modalRef.style.display = 'none';
    }
});

// ==========================================
// 4. CREADOR Y PUBLICADOR DE CONTENIDO
// ==========================================
const inputTexto = document.getElementById('input-publicacion');
const inputMedia = document.getElementById('input-media-publicacion');
const btnPublicar = document.getElementById('btn-publicar');
const contenedorVistaPrevia = document.getElementById('vista-previa-contenedor');
const mediaVistaPrevia = document.getElementById('media-vista-previa');
const btnQuitarMedia = document.getElementById('btn-quitar-media');

let archivosAdjuntosProcesados = [];

if (inputMedia) {
    inputMedia.addEventListener('change', (e) => {
        const archivos = Array.from(e.target.files);
        if (archivos.length === 0) return;

        if (archivos.length > 6) {
            alert('⚠️ Solo puedes subir un máximo de 6 fotos o videos a la vez.');
            inputMedia.value = '';
            return;
        }

        archivosAdjuntosProcesados = [];
        if (mediaVistaPrevia) mediaVistaPrevia.innerHTML = '';

        let procesados = 0;
        archivos.forEach(archivo => {
            const lector = new FileReader();
            lector.onload = function(evento) {
                const base64 = evento.target.result;
                const esImagen = archivo.type.startsWith('image/');
                
                archivosAdjuntosProcesados.push({
                    media: base64,
                    tipoMedia: esImagen ? 'imagen' : 'video'
                });

                procesados++;
                
                if (procesados === archivos.length) {
                    if (mediaVistaPrevia) {
                        let htmlPrevia = `<div style="display: grid; grid-template-columns: repeat(${archivosAdjuntosProcesados.length > 1 ? 2 : 1}, 1fr); gap: 6px; margin-top: 10px;">`;
                        archivosAdjuntosProcesados.forEach(item => {
                            htmlPrevia += item.tipoMedia === 'imagen'
                                ? `<img src="${item.media}" style="width: 100%; height: 120px; object-fit: cover; border-radius: 8px;">`
                                : `<video src="${item.media}" controls style="width: 100%; height: 120px; object-fit: cover; border-radius: 8px;"></video>`;
                        });
                        htmlPrevia += `</div>`;
                        mediaVistaPrevia.innerHTML = htmlPrevia;
                    }
                    if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'block';
                }
            };
            lector.readAsDataURL(archivo);
        });
    });
}

if (btnQuitarMedia) {
    btnQuitarMedia.addEventListener('click', (e) => {
        if (e) e.preventDefault();
        archivosAdjuntosProcesados = [];
        if (inputMedia) inputMedia.value = '';
        if (mediaVistaPrevia) mediaVistaPrevia.innerHTML = '';
        if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'none';
    });
}

if (btnPublicar) {
    btnPublicar.addEventListener('click', (e) => {
        if (e) e.preventDefault(); // Previene recargas si está dentro de un <form>

        const texto = inputTexto ? inputTexto.value.trim() : '';

        if (!texto && archivosAdjuntosProcesados.length === 0) {
            alert('Escribe un mensaje o adjunta al menos una foto/video antes de publicar.');
            return;
        }

        const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
        const idUnico = Date.now();
        const fechaHoraFinal = typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString();

        if (typeof guardarEnAlbumFotos === 'function') {
            archivosAdjuntosProcesados.forEach((adjunto, index) => {
                if (adjunto.tipoMedia === 'imagen') {
                    guardarEnAlbumFotos(idUnico + index, adjunto.media, texto || 'Foto de publicación', fechaHoraFinal);
                }
            });
        }

        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        const nuevoPost = {
            id: idUnico,
            nombreUsuario: perfilGuardado.nombre || 'Usuario FOCA',
            fotoUsuario: perfilGuardado.foto || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300',
            texto: texto,
            archivos: archivosAdjuntosProcesados,
            media: archivosAdjuntosProcesados.length > 0 ? archivosAdjuntosProcesados[0].media : null,
            tipoMedia: archivosAdjuntosProcesados.length > 0 ? archivosAdjuntosProcesados[0].tipoMedia : null,
            fecha: fechaHoraFinal,
            likes: 0,
            dislikes: 0,
            miVoto: null,
            comentarios: []
        };

        posts.unshift(nuevoPost);
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

        if (inputTexto) inputTexto.value = '';
        if (inputMedia) inputMedia.value = '';
        archivosAdjuntosProcesados = [];
        if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'none';

        if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
        if (typeof renderizarAlbumPerfil === 'function') renderizarAlbumPerfil();
    });
}
// ==========================================
// MÓDULO: EXPLORAR USUARIOS, BÚSQUEDA Y CARRUSEL
// ==========================================

window.usuariosComunidad = [
    { id: 101, nombre: 'Lucía Gómez', profesion: '🎨 Diseñadora UI/UX', ubicacion: '📍 Madrid, España', foto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=300', publicaciones: 12 },
    { id: 102, nombre: 'Carlos Mendoza', profesion: '🎮 Desarrollador de Videojuegos', ubicacion: '📍 Barcelona, España', foto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=300', publicaciones: 8 },
    { id: 103, nombre: 'Elena Rostova', profesion: '📸 Fotógrafa Profesional', ubicacion: '📍 Valencia, España', foto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=300', publicaciones: 24 },
    { id: 104, nombre: 'Mateo Silva', profesion: '💻 Programador Full Stack', ubicacion: '📍 Alicante, España', foto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=300', publicaciones: 5 }
];

window.paginaCarruselUsuarios = window.paginaCarruselUsuarios || 0;

const inputBuscador = document.getElementById('input-buscador-usuarios');
const cabeceraStalker = document.getElementById('cabecera-stalker');
const tituloMuroStalker = document.getElementById('titulo-muro-stalker');
const btnVolverNoticias = document.getElementById('btn-volver-noticias-general');

function obtenerTarjetasPorPagina() {
    return window.innerWidth <= 600 ? 1 : 3;
}

window.renderizarTarjetasUsuarios = function(filtro = '') {
    const contenedorUsuariosGrid = document.getElementById('contenedor-usuarios-explorar');
    if (!contenedorUsuariosGrid) return;

    const usuariosFiltrados = window.usuariosComunidad.filter(u => 
        u.nombre.toLowerCase().includes(filtro.toLowerCase()) ||
        u.profesion.toLowerCase().includes(filtro.toLowerCase())
    );

    if (usuariosFiltrados.length === 0) {
        contenedorUsuariosGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; opacity: 0.85; color: #fff;">No se encontraron usuarios con "${filtro}".</p>`;
        return;
    }

    const tarjetasPorPagina = obtenerTarjetasPorPagina();
    const totalPaginas = Math.ceil(usuariosFiltrados.length / tarjetasPorPagina);

    if (window.paginaCarruselUsuarios >= totalPaginas) {
        window.paginaCarruselUsuarios = 0;
    }

    const inicio = window.paginaCarruselUsuarios * tarjetasPorPagina;
    const usuariosVisibles = usuariosFiltrados.slice(inicio, inicio + tarjetasPorPagina);

    let solicitudes = JSON.parse(localStorage.getItem('foca_solicitudes')) || {};

    let html = '';
    usuariosVisibles.forEach(user => {
        let estadoBoton = '➕ Agregar';
        let estiloBoton = 'background: #0066cc; color: #ffffff;';
        let tituloToolTip = 'Enviar solicitud de amistad';

        if (solicitudes[user.id] === 'pendiente') {
            estadoBoton = '⏳ Pendiente';
            estiloBoton = 'background: rgba(255, 255, 255, 0.6); color: #65676b; border: 1px solid rgba(255,255,255,0.8);';
            tituloToolTip = 'Haz clic para cancelar la solicitud';
        } else if (solicitudes[user.id] === 'aceptado') {
            estadoBoton = '❌ Dejar de ser amigos';
            estiloBoton = 'background: rgba(220, 53, 69, 0.85); color: #ffffff; font-weight: bold;';
            tituloToolTip = 'Haz clic para eliminar de tus amigos';
        }

        html += `
            <div class="tarjeta-amigo-chat" 
                 onclick="stalkearUsuario(${user.id})" 
                 title="Haz clic para ver el muro de ${user.nombre}" 
                 style="padding: 18px; border-radius: 16px; text-align: center; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s;" 
                 onmouseover="this.style.transform='translateY(-3px)'" 
                 onmouseout="this.style.transform='translateY(0)'">
                
                <div style="position: relative; display: inline-block;">
                    <img src="${user.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 64px; height: 64px; border-radius: 50%; object-fit: cover; border: 2px solid #0066cc;">
                </div>
                
                <strong style="display: block; font-size: 15px; margin-top: 10px; color: #fff;">${user.nombre}</strong>
                <p style="font-size: 11px; color: #0066cc; margin: 2px 0 4px 0; font-weight: 600;">${user.profesion}</p>
                <p style="font-size: 10px; opacity: 0.7; margin: 0 0 8px 0; color: #ddd;">${user.ubicacion}</p>
                <span style="font-size: 10px; padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.4); color: #fff;">📝 ${user.publicaciones} posts</span>

                <div style="margin-top: 12px;">
                    <button class="btn-agregar-amigo" 
                            style="${estiloBoton} width: 100%; padding: 8px 12px; border: none; border-radius: 20px; font-weight: bold; font-size: 12px; cursor: pointer; transition: background 0.2s; box-shadow: 0 3px 10px rgba(0,0,0,0.1);" 
                            title="${tituloToolTip}" 
                            onclick="event.stopPropagation(); enviarSolicitudAmistad(${user.id});">
                        ${estadoBoton}
                    </button>
                </div>
            </div>
        `;
    });

    contenedorUsuariosGrid.innerHTML = html;
};

window.moverCarruselUsuarios = function(direccion) {
    const filtro = document.getElementById('input-buscador-usuarios')?.value.trim() || '';
    const usuariosFiltrados = window.usuariosComunidad.filter(u => 
        u.nombre.toLowerCase().includes(filtro.toLowerCase()) ||
        u.profesion.toLowerCase().includes(filtro.toLowerCase())
    );

    const tarjetasPorPagina = obtenerTarjetasPorPagina();
    const totalPaginas = Math.ceil(usuariosFiltrados.length / tarjetasPorPagina);

    if (totalPaginas <= 1) return;

    window.paginaCarruselUsuarios += direccion;

    if (window.paginaCarruselUsuarios < 0) {
        window.paginaCarruselUsuarios = totalPaginas - 1;
    } else if (window.paginaCarruselUsuarios >= totalPaginas) {
        window.paginaCarruselUsuarios = 0;
    }

    renderizarTarjetasUsuarios(filtro);
};

window.addEventListener('resize', () => {
    const filtro = document.getElementById('input-buscador-usuarios')?.value.trim() || '';
    renderizarTarjetasUsuarios(filtro);
});

if (inputBuscador) {
    inputBuscador.addEventListener('input', (e) => {
        window.paginaCarruselUsuarios = 0;
        renderizarTarjetasUsuarios(e.target.value.trim());
    });
}

window.stalkearUsuario = function(idUsuario) {
    const usuario = window.usuariosComunidad ? window.usuariosComunidad.find(u => u.id == idUsuario) : null;
    if (!usuario) return;

    if (cabeceraStalker && tituloMuroStalker) {
        tituloMuroStalker.textContent = `📌 Muro de publicaciones de ${usuario.nombre}`;
        cabeceraStalker.style.display = 'block';
    }

    const todasLasPublicaciones = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    const postsUsuario = todasLasPublicaciones.filter(p => p.idUsuario == idUsuario || p.usuarioId == idUsuario || p.nombreUsuario === usuario.nombre);
    const fotosUsuario = postsUsuario.filter(p => p.media || (p.archivos && p.archivos.length > 0));

    let htmlTarjetaPerfil = `
        <div class="tarjeta-creador" style="margin-top: 20px; backdrop-filter: blur(8px); border-radius: 18px; padding: 20px; text-align: center; background: rgba(125, 125, 125, 0.08); border: 1px solid rgba(125, 125, 125, 0.15); color: #fff;">
            <img src="${usuario.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 86px; height: 86px; border-radius: 50%; object-fit: cover; border: 3px solid #0066cc; margin-bottom: 10px;">
            <h3 style="margin: 0 0 4px 0; font-size: 18px; color: inherit;">${usuario.nombre}</h3>
            <p style="margin: 0 0 14px 0; font-size: 13px; opacity: 0.7;">${usuario.profesion || 'Miembro de FOCA'}</p>

            <div style="display: flex; gap: 10px; justify-content: center;">
                <button onclick="if(typeof enviarSolicitudAmistad === 'function') enviarSolicitudAmistad(${usuario.id})" style="padding: 9px 16px; background: #0066cc; color: white; border: none; border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer;">
                    ➕ Añadir Amigo
                </button>
                <button onclick="if(typeof abrirConversacionChat === 'function') abrirConversacionChat(${usuario.id})" style="padding: 9px 16px; background: rgba(125, 125, 125, 0.15); color: inherit; border: 1px solid rgba(125, 125, 125, 0.2); border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer;">
                    💬 Enviar Mensaje
                </button>
            </div>
        </div>
    `;

    let htmlGaleria = '<h4 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.2px; opacity: 0.8; margin: 20px 0 10px 0; font-weight: 700; color: #fff;">🖼️ Galería de Fotos</h4>';
    if (fotosUsuario.length > 0) {
        let fotosHTML = '';
        fotosUsuario.forEach(post => {
            const urlImg = post.media || (post.archivos && post.archivos[0] ? post.archivos[0].media : '');
            if (urlImg) {
                fotosHTML += `<img src="${urlImg}" style="width: 100%; height: 105px; object-fit: cover; border-radius: 10px; cursor: pointer;" onclick="if(typeof abrirVisorImagen === 'function') abrirVisorImagen(${post.id})">`;
            }
        });
        htmlGaleria += `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">${fotosHTML}</div>`;
    } else {
        htmlGaleria += `<p style="font-size: 12.5px; opacity: 0.6; text-align: center; padding: 12px; background: rgba(125,125,125,0.05); border-radius: 10px; color: #fff;">Sin fotos en la galería por el momento.</p>`;
    }

    let htmlPosts = '<h4 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.2px; opacity: 0.8; margin: 20px 0 10px 0; font-weight: 700; color: #fff;">📌 Publicaciones en el Muro</h4>';
    
    if (postsUsuario.length > 0) {
        postsUsuario.forEach(post => {
            let htmlMedia = '';
            if (post.archivos && post.archivos.length > 0) {
                const totalArchivos = post.archivos.length;
                const funcionVisor = totalArchivos > 1 ? `abrirVisorMultimedias(${post.id})` : `abrirVisorImagen(${post.id})`;
                const altoContenedor = totalArchivos > 1 ? '220px' : '400px';

                htmlMedia = `<div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; display: grid; grid-template-columns: repeat(${totalArchivos > 1 ? 2 : 1}, 1fr); gap: 4px; background: #000000;" onclick="${funcionVisor}">`;
                post.archivos.slice(0, 4).forEach((arch, idx) => {
                    if (arch.tipoMedia === 'imagen') {
                        htmlMedia += `<div style="position: relative; height: ${altoContenedor}; background: #000000;">
                            <img src="${arch.media}" style="width: 100%; height: 100%; object-fit: cover; display: block;">
                            ${idx === 3 && totalArchivos > 4 ? `<div style="position: absolute; inset: 0; background: rgba(0,0,0,0.5); color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: bold;">+${totalArchivos - 4}</div>` : ''}
                        </div>`;
                    } else if (arch.tipoMedia === 'video') {
                        htmlMedia += `<div style="position: relative; height: ${altoContenedor}; background: #000000;">
                            <video src="${arch.media}" style="width: 100%; height: 100%; object-fit: cover; display: block;"></video>
                        </div>`;
                    }
                });
                htmlMedia += `</div>`;
            } else if (post.media) {
                htmlMedia = `<div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; background: #000000; text-align: center;" onclick="abrirVisorImagen(${post.id})">
                    <img src="${post.media}" style="width: 100%; max-height: 450px; height: auto; object-fit: contain; display: block; margin: 0 auto;">
                </div>`;
            }

            const estiloLike = post.miVoto === 'like' ? 'background: #0066cc !important; color: #ffffff !important;' : '';
            const estiloDislike = post.miVoto === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important;' : '';

            htmlPosts += `
                <div class="tarjeta-creador" style="margin-top: 14px; backdrop-filter: blur(8px); border-radius: 18px; padding: 20px; position: relative; color: #fff;">
                    <button class="btn-tres-puntos" onclick="if(typeof reportarPublicacion==='function') reportarPublicacion(${post.id}, '${post.usuarioId || post.idUsuario || ''}', '${post.nombreUsuario || 'Usuario'}'); else alert('Reporte enviado.');" style="position: absolute; top: 15px; right: 15px; background: transparent; border: none; font-size: 20px; cursor: pointer; opacity: 0.7; color: #fff;">···</button>

                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
                        <img src="${usuario.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover;">
                        <div>
                            <strong style="font-size: 15px;">${usuario.nombre}</strong>
                            <p style="font-size: 12px; opacity: 0.7; margin: 0;">${post.fecha || 'Reciente'}</p>
                        </div>
                    </div>

                    ${post.texto ? `<p class="texto-publicacion-principal" style="font-size: 15px; line-height: 1.55; margin: 0; word-break: break-word;">${post.texto}</p>` : ''}
                    ${htmlMedia}

                    <div class="interacciones-post" style="margin-top: 14px; display: flex; gap: 8px;">
                        <button class="btn-interaccion" style="${estiloLike}" onclick="accMeGusta(${post.id})">👍 ${post.likes || 0}</button>
                        <button class="btn-interaccion" style="${estiloDislike}" onclick="accNoMeGusta(${post.id})">👎 ${post.dislikes || 0}</button>
                        <button class="btn-interaccion" onclick="accComentar(${post.id})">💬 ${post.comentarios ? post.comentarios.length : 0}</button>
                        <button class="btn-interaccion btn-compartir" onclick="accCompartir(${post.id})">🔁</button>
                    </div>
                </div>
            `;
        });
    } else {
        htmlPosts += `
            <div class="tarjeta-creador" style="margin-top: 14px; backdrop-filter: blur(8px); border-radius: 18px; padding: 24px; text-align: center; color: #fff;">
                <p style="font-size: 15px; font-weight: 500; margin-bottom: 6px;">💬 "¡Hola a todos! Bienvenidos a mi muro personal en FOCA."</p>
                <p style="font-size: 12.5px; opacity: 0.6; margin: 0;">Este usuario no tiene publicaciones recientes en su muro.</p>
            </div>
        `;
    }

    const zonaMuro = document.getElementById('muro-publicaciones-noticias');
    if (zonaMuro) zonaMuro.innerHTML = htmlTarjetaPerfil + htmlGaleria + htmlPosts;
};

if (btnVolverNoticias) {
    btnVolverNoticias.addEventListener('click', () => {
        if (cabeceraStalker) cabeceraStalker.style.display = 'none';
        renderizarPublicacionesNoticias();
    });
}

// ==========================================
// LÓGICA DE REACCIONES (REACCIÓN ÚNICA POR TARJETA)
// ==========================================

const REACCIONES_MAP = {
    'love': { emoji: '❤️', color: '#ff2d55' },
    'fire': { emoji: '🔥', color: '#ff9500' },
    'wow':  { emoji: '😮', color: '#ffcc00' },
    'haha': { emoji: '😂', color: '#ffcc00' },
    'clap': { emoji: '👏', color: '#34c759' }
};

let temporizadorLongPress = null;

window.togglePanelReacciones = function(postId, evento) {
    if (evento) {
        evento.preventDefault();
        evento.stopPropagation();
    }
    
    const elemento = evento.currentTarget || evento.target;
    const tarjetaTarget = elemento.closest('.tarjeta-creador');
    const panelTarget = tarjetaTarget ? tarjetaTarget.querySelector('.panel-reacciones-flotante') : null;

    document.querySelectorAll('.panel-reacciones-flotante').forEach(p => {
        if (p !== panelTarget) p.classList.remove('activo');
    });

    if (panelTarget) {
        panelTarget.classList.toggle('activo');
    }
};

window.iniciarTouchReaccion = function(postId, evento) {
    temporizadorLongPress = setTimeout(() => {
        window.togglePanelReacciones(postId, evento);
    }, 350);
};

window.cancelarTouchReaccion = function() {
    if (temporizadorLongPress) clearTimeout(temporizadorLongPress);
};

window.seleccionarReaccion = function(idPost, reaccionClave, evento) {
    if (evento) evento.stopPropagation();

    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post) {
        if (!post.reaccionesDetalle) post.reaccionesDetalle = {};
        
        const perfil = typeof window.obtenerPerfilActivo === 'function' 
            ? window.obtenerPerfilActivo() 
            : (JSON.parse(localStorage.getItem('foca_perfil')) || { id: Date.now(), nombre: 'Un usuario' });

        const userId = perfil.id || perfil.nombre;
        const claveElegida = reaccionClave || 'love';

        // Si vuelve a presionar la misma reacción, la quita
        if (post.reaccionesDetalle[userId] === claveElegida) {
            delete post.reaccionesDetalle[userId];
            post.miVoto = null;
        } else {
            post.reaccionesDetalle[userId] = claveElegida;
            post.miVoto = claveElegida;

            // 🔔 Registrar la notificación con el emoji exacto
            if (typeof window.registrarNotificacion === 'function') {
                const infoReaccion = REACCIONES_MAP[claveElegida] || { emoji: '❤️' };
                window.registrarNotificacion({
                    postId: idPost,
                    usuarioOrigen: perfil.nombre,
                    usuarioDestinoId: post.usuarioId,
                    mensaje: `reaccionó con ${infoReaccion.emoji} a tu publicación`,
                    texto: `<strong>${perfil.nombre}</strong> reaccionó con ${infoReaccion.emoji} a tu publicación`
                });
            }
        }

        // Actualizar el número total de likes/reacciones
        post.likes = Object.keys(post.reaccionesDetalle).length;

        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
        if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
        if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
            window.renderizarFotoEnVisor();
        }
    }
};

// ==========================================
// FUNCIONES DE RENDERIZADO DE MURO
// ==========================================

function renderizarPublicacionesNoticias() {
    const contenedorMuroNoticias = document.getElementById('muro-publicaciones-noticias');
    const posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];

    if (!contenedorMuroNoticias) return;

    if (posts.length === 0) {
        contenedorMuroNoticias.innerHTML = `<div class="tarjeta-creador" style="text-align: center; opacity: 0.7; margin-top: 20px; color: #fff;">No hay publicaciones disponibles. ¡Haz la primera!</div>`;
        return;
    }

    let html = '';
    posts.forEach(post => {
        let htmlMedia = '';

        if (post.archivos && post.archivos.length > 0) {
            const totalArchivos = post.archivos.length;
            const funcionVisor = totalArchivos > 1 ? `abrirVisorMultimedias(${post.id})` : `abrirVisorImagen(${post.id})`;
            const altoContenedor = totalArchivos > 1 ? '260px' : '500px';

            htmlMedia = `<div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; display: grid; grid-template-columns: repeat(${totalArchivos > 1 ? 2 : 1}, 1fr); gap: 4px; background: #000000;" onclick="${funcionVisor}">`;
            
            post.archivos.slice(0, 4).forEach((arch, idx) => {
                if (arch.tipoMedia === 'imagen') {
                    htmlMedia += `<div style="position: relative; height: ${altoContenedor}; display: flex; align-items: center; justify-content: center; background: #000000;">
                        <img src="${arch.media}" class="foto-post-publicacion" style="width: 100%; height: 100%; object-fit: ${totalArchivos > 1 ? 'cover' : 'contain'}; display: block;">
                        ${idx === 3 && totalArchivos > 4 ? `<div style="position: absolute; inset: 0; background: rgba(0,0,0,0.5); color: white; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold;">+${totalArchivos - 4}</div>` : ''}
                    </div>`;
                } else if (arch.tipoMedia === 'video') {
                    htmlMedia += `<div style="position: relative; height: ${altoContenedor}; background: #000000;">
                        <video src="${arch.media}" style="width: 100%; height: 100%; object-fit: ${totalArchivos > 1 ? 'cover' : 'contain'}; display: block;"></video>
                    </div>`;
                }
            });
            htmlMedia += `</div>`;
        } else if (post.media) {
            htmlMedia = `
                <div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; background: #000000; text-align: center;" onclick="abrirVisorImagen(${post.id})" title="Hacer clic para ampliar">
                    <img src="${post.media}" class="foto-post-publicacion" style="width: 100%; max-height: 650px; height: auto; object-fit: contain; display: block; margin: 0 auto;">
                </div>`;
        }

        let htmlPostCitado = '';
        if (post.postCitado) {
            const mediaCitada = (post.postCitado.archivos && post.postCitado.archivos.length > 0) 
                ? `<img src="${post.postCitado.archivos[0].media}" style="width:100%; max-height:180px; object-fit:cover; border-radius:8px; margin-top:8px;">`
                : (post.postCitado.media ? `<img src="${post.postCitado.media}" style="width:100%; max-height:180px; object-fit:cover; border-radius:8px; margin-top:8px;">` : '');

            htmlPostCitado = `
                <div style="margin-top: 12px; border: 1px solid rgba(255, 255, 255, 0.15); background: rgba(0,0,0,0.3); border-radius: 12px; padding: 12px; cursor: pointer;" onclick="if(typeof marcarYAbrirNotificacion==='function') marcarYAbrirNotificacion(null, ${post.postCitado.id})">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                        <img src="${post.postCitado.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover;">
                        <strong style="font-size: 13px; color: #fff;">${post.postCitado.nombreUsuario}</strong>
                        <span style="font-size: 11px; opacity: 0.6; color: #ccc;">${post.postCitado.fecha}</span>
                    </div>
                    ${post.postCitado.texto ? `<p style="font-size: 14px; margin: 0; opacity: 0.9; color: #fff;">${post.postCitado.texto}</p>` : ''}
                    ${mediaCitada}
                </div>
            `;
        }

        const htmlComentarios = window.generarHTMLComentarios ? window.generarHTMLComentarios(post) : '';
        const estiloDislike = post.miVoto === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important; border-color: #bd2130 !important; font-weight: bold !important;' : '';

        const reaccionActiva = post.miVoto && REACCIONES_MAP[post.miVoto] ? REACCIONES_MAP[post.miVoto] : null;
        let textoBotonLike = `👍 ${post.likes || 0}`;
        let estiloLike = '';

        if (reaccionActiva) {
            textoBotonLike = `${reaccionActiva.emoji} ${post.likes || 0}`;
            estiloLike = `background: ${reaccionActiva.color} !important; color: #ffffff !important; font-weight: bold !important;`;
        } else if (post.miVoto === 'like') {
            estiloLike = 'background: #0066cc !important; color: #ffffff !important; border-color: #0052a5 !important; font-weight: bold !important;';
        }

        html += `
            <div class="tarjeta-creador" style="margin-top: 20px; backdrop-filter: blur(8px); border-radius: 18px; padding: 20px; position: relative; color: #fff;">
                <button class="btn-tres-puntos" onclick="if(typeof reportarPublicacion==='function') reportarPublicacion(${post.id}, '${post.usuarioId || post.idUsuario || ''}', '${post.nombreUsuario || 'Usuario'}'); else alert('Reporte enviado.');" title="Opciones / Reportar" style="position: absolute; top: 15px; right: 15px; background: transparent; border: none; font-size: 20px; font-weight: bold; cursor: pointer; opacity: 0.7; padding: 2px 8px; border-radius: 50%; color: #fff;">···</button>

                <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px; padding-right: 30px;">
                    <img src="${post.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover;">
                    <div>
                        <strong style="font-size: 16px;">${post.nombreUsuario || 'Usuario FOCA'}</strong>
                        ${post.subtitulo ? `<p style="font-size: 11px; color: #0066cc; margin: 0;">${post.subtitulo}</p>` : ''}
                        <p style="font-size: 12px; opacity: 0.7; margin: 0;">${post.fecha || 'Reciente'}</p>
                    </div>
                </div>

                ${post.texto ? `<p class="texto-publicacion-principal" style="font-size: 16px; line-height: 1.55; margin: 0; word-break: break-word;">${post.texto}</p>` : ''}
                ${htmlPostCitado}
                ${htmlMedia}
                ${htmlComentarios}

                <div class="interacciones-post">
                    <div class="contenedor-reaccion-wrapper">
                        <div class="panel-reacciones-flotante" id="panel-reacciones-${post.id}">
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'love', event)" title="Me Encanta">❤️</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'fire', event)" title="Brutal">🔥</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'wow', event)" title="Sorprende">😮</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'haha', event)" title="Me Divierte">😂</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'clap', event)" title="Aplauso">👏</span>
                        </div>

                        <button class="btn-interaccion" style="${estiloLike}" 
                                onclick="seleccionarReaccion(${post.id}, null, event)" 
                                onmouseenter="if(typeof togglePanelReacciones === 'function') togglePanelReacciones(${post.id}, event)"
                                ontouchstart="if(typeof iniciarTouchReaccion === 'function') iniciarTouchReaccion(${post.id}, event)"
                                ontouchend="if(typeof cancelarTouchReaccion === 'function') cancelarTouchReaccion()">
                            ${textoBotonLike}
                        </button>
                    </div>

                    <button class="btn-interaccion" style="${estiloDislike}" onclick="accNoMeGusta(${post.id})">👎 ${post.dislikes || 0}</button>
                    <button class="btn-interaccion" onclick="accComentar(${post.id})">💬 ${post.comentarios ? post.comentarios.length : 0}</button>
                    <button class="btn-interaccion btn-compartir" onclick="accCompartir(${post.id})">🔁</button>
                </div>
            </div>
        `;
    });

    contenedorMuroNoticias.innerHTML = html;
}

function renderizarPublicaciones() {
    const contenedorMuro = document.getElementById('muro-publicaciones');
    const posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];

    const elContadorPubs = document.getElementById('stat-publicaciones');
    if (elContadorPubs) elContadorPubs.textContent = posts.length;

    if (posts.length === 0) {
        if (contenedorMuro) contenedorMuro.innerHTML = `<div class="tarjeta-creador" style="text-align: center; opacity: 0.7; margin-top: 20px; color: #fff;">No hay publicaciones disponibles. ¡Haz la primera!</div>`;
        return;
    }

    let html = '';
    posts.forEach(post => {
        let htmlMedia = '';

        if (post.archivos && post.archivos.length > 0) {
            const totalArchivos = post.archivos.length;
            const funcionVisor = totalArchivos > 1 ? `abrirVisorMultimedias(${post.id})` : `abrirVisorImagen(${post.id})`;
            const altoContenedor = totalArchivos > 1 ? '260px' : '500px';

            htmlMedia = `<div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; display: grid; grid-template-columns: repeat(${totalArchivos > 1 ? 2 : 1}, 1fr); gap: 4px; background: #000000;" onclick="${funcionVisor}">`;
            
            post.archivos.slice(0, 4).forEach((arch, idx) => {
                if (arch.tipoMedia === 'imagen') {
                    htmlMedia += `<div style="position: relative; height: ${altoContenedor}; display: flex; align-items: center; justify-content: center; background: #000000;">
                        <img src="${arch.media}" class="foto-post-publicacion" style="width: 100%; height: 100%; object-fit: ${totalArchivos > 1 ? 'cover' : 'contain'}; display: block;">
                        ${idx === 3 && totalArchivos > 4 ? `<div style="position: absolute; inset: 0; background: rgba(0,0,0,0.5); color: white; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold;">+${totalArchivos - 4}</div>` : ''}
                    </div>`;
                } else if (arch.tipoMedia === 'video') {
                    htmlMedia += `<div style="position: relative; height: ${altoContenedor}; background: #000000;">
                        <video src="${arch.media}" style="width: 100%; height: 100%; object-fit: ${totalArchivos > 1 ? 'cover' : 'contain'}; display: block;"></video>
                    </div>`;
                }
            });
            htmlMedia += `</div>`;
        } else if (post.media) {
            htmlMedia = `
                <div style="margin-top: 12px; border-radius: 12px; overflow: hidden; cursor: pointer; background: #000000; text-align: center;" onclick="abrirVisorImagen(${post.id})" title="Hacer clic para ampliar">
                    <img src="${post.media}" class="foto-post-publicacion" style="width: 100%; max-height: 650px; height: auto; object-fit: contain; display: block; margin: 0 auto;">
                </div>`;
        }

        let htmlPostCitado = '';
        if (post.postCitado) {
            const mediaCitada = (post.postCitado.archivos && post.postCitado.archivos.length > 0) 
                ? `<img src="${post.postCitado.archivos[0].media}" style="width:100%; max-height:180px; object-fit:cover; border-radius:8px; margin-top:8px;">`
                : (post.postCitado.media ? `<img src="${post.postCitado.media}" style="width:100%; max-height:180px; object-fit:cover; border-radius:8px; margin-top:8px;">` : '');

            htmlPostCitado = `
                <div style="margin-top: 12px; border: 1px solid rgba(255, 255, 255, 0.15); background: rgba(0,0,0,0.3); border-radius: 12px; padding: 12px; cursor: pointer;" onclick="if(typeof marcarYAbrirNotificacion==='function') marcarYAbrirNotificacion(null, ${post.postCitado.id})">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                        <img src="${post.postCitado.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover;">
                        <strong style="font-size: 13px; color: #fff;">${post.postCitado.nombreUsuario}</strong>
                        <span style="font-size: 11px; opacity: 0.6; color: #ccc;">${post.postCitado.fecha}</span>
                    </div>
                    ${post.postCitado.texto ? `<p style="font-size: 14px; margin: 0; opacity: 0.9; color: #fff;">${post.postCitado.texto}</p>` : ''}
                    ${mediaCitada}
                </div>
            `;
        }

        const htmlComentarios = window.generarHTMLComentarios ? window.generarHTMLComentarios(post) : '';
        const estiloDislike = post.miVoto === 'dislike' ? 'background: #dc3545 !important; color: #ffffff !important; border-color: #bd2130 !important; font-weight: bold !important;' : '';

        const reaccionActiva = post.miVoto && REACCIONES_MAP[post.miVoto] ? REACCIONES_MAP[post.miVoto] : null;
        let textoBotonLike = `👍 ${post.likes || 0}`;
        let estiloLike = '';

        if (reaccionActiva) {
            textoBotonLike = `${reaccionActiva.emoji} ${post.likes || 0}`;
            estiloLike = `background: ${reaccionActiva.color} !important; color: #ffffff !important; font-weight: bold !important;`;
        } else if (post.miVoto === 'like') {
            estiloLike = 'background: #0066cc !important; color: #ffffff !important; border-color: #0052a5 !important; font-weight: bold !important;';
        }

        html += `
            <div class="tarjeta-creador" style="margin-top: 20px; backdrop-filter: blur(8px); border-radius: 18px; padding: 20px; position: relative; color: #fff;">
                <button class="btn-tres-puntos" onclick="if(typeof reportarPublicacion==='function') reportarPublicacion(${post.id}, '${post.usuarioId || post.idUsuario || ''}', '${post.nombreUsuario || 'Usuario'}'); else alert('Reporte enviado.');" title="Opciones / Reportar" style="position: absolute; top: 15px; right: 15px; background: transparent; border: none; font-size: 20px; font-weight: bold; cursor: pointer; opacity: 0.7; padding: 2px 8px; border-radius: 50%; color: #fff;">···</button>

                <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px; padding-right: 30px;">
                    <img src="${post.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover;">
                    <div>
                        <strong style="font-size: 16px;">${post.nombreUsuario || 'Usuario FOCA'}</strong>
                        ${post.subtitulo ? `<p style="font-size: 11px; color: #0066cc; margin: 0;">${post.subtitulo}</p>` : ''}
                        <p style="font-size: 12px; opacity: 0.7; margin: 0;">${post.fecha || 'Reciente'}</p>
                    </div>
                </div>

                ${post.texto ? `<p class="texto-publicacion-principal" style="font-size: 16px; line-height: 1.55; margin: 0; word-break: break-word;">${post.texto}</p>` : ''}
                ${htmlPostCitado}
                ${htmlMedia}
                ${htmlComentarios}

                <div class="interacciones-post">
                    <div class="contenedor-reaccion-wrapper">
                        <div class="panel-reacciones-flotante" id="panel-reacciones-${post.id}">
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'love', event)" title="Me Encanta">❤️</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'fire', event)" title="Brutal">🔥</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'wow', event)" title="Sorprende">😮</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'haha', event)" title="Me Divierte">😂</span>
                            <span class="emoji-reaccion" onclick="seleccionarReaccion(${post.id}, 'clap', event)" title="Aplauso">👏</span>
                        </div>

                        <button class="btn-interaccion" style="${estiloLike}" 
                                onclick="seleccionarReaccion(${post.id}, null, event)" 
                                onmouseenter="if(typeof togglePanelReacciones === 'function') togglePanelReacciones(${post.id}, event)"
                                ontouchstart="if(typeof iniciarTouchReaccion === 'function') iniciarTouchReaccion(${post.id}, event)"
                                ontouchend="if(typeof cancelarTouchReaccion === 'function') cancelarTouchReaccion()">
                            ${textoBotonLike}
                        </button>
                    </div>

                    <button class="btn-interaccion" style="${estiloDislike}" onclick="accNoMeGusta(${post.id})">👎 ${post.dislikes || 0}</button>
                    <button class="btn-interaccion" onclick="accComentar(${post.id})">💬 ${post.comentarios ? post.comentarios.length : 0}</button>
                    <button class="btn-interaccion btn-eliminar" onclick="accEliminar(${post.id})">❌</button>
                </div>
            </div>
        `;
    });

    if (contenedorMuro) contenedorMuro.innerHTML = html;
}

window.actualizarVistaEnVivo = function() {
    if (typeof renderizarPerfil === 'function') renderizarPerfil();
    if (typeof renderizarAlbumPerfil === 'function') renderizarAlbumPerfil();
    renderizarPublicaciones();
    renderizarPublicacionesNoticias();
    if (typeof renderizarTarjetasUsuarios === 'function') renderizarTarjetasUsuarios();
};

// Carga e inicialización al arrancar
renderizarPublicaciones();
renderizarPublicacionesNoticias();
if (typeof renderizarTarjetasUsuarios === 'function') renderizarTarjetasUsuarios();

// BANCO DE EMOJIS ORGANIZADO POR CATEGORÍAS
const BANCO_EMOJIS = {
    caras: ['😀', '😂', '😅', '😍', '😎', '😊', '🥳', '🤔', '😴', '😭', '🤯', '😡', '😜', '🙄', '😇', '😷', '💩', '🤡'],
    gestos: ['👍', '👎', '👏', '🙌', '🙏', '💪', '✌️', '👋', '👊', '🔥', '✨', '💯', '🤝', '👈', '👉'],
    corazones: ['❤️', '💖', '💙', '💚', '💛', '💜', '🖤', '🤍', '💔', '💕', '💘', '💞'],
    objetos: ['🎉', '🎁', '⚽', '🎮', '☕', '🍕', '🍺', '🚗', '💡', '📱', '🎶', '⭐']
};

window.toggleMenuEmojisChat = function() {
    const menu = document.getElementById('menu-emojis-chat');
    if (!menu) return;

    if (menu.style.display === 'none' || menu.style.display === '') {
        menu.style.display = 'flex';
        window.filtrarCategoriaEmojis('caras');
    } else {
        menu.style.display = 'none';
    }
};

window.filtrarCategoriaEmojis = function(categoria) {
    const grid = document.getElementById('grid-emojis-lista');
    if (!grid || !BANCO_EMOJIS[categoria]) return;

    grid.innerHTML = '';
    BANCO_EMOJIS[categoria].forEach(emoji => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'emoji-btn';
        btn.textContent = emoji;
        btn.onclick = () => window.insertarEmojiEnChat(emoji);
        grid.appendChild(btn);
    });
};

window.insertarEmojiEnChat = function(emoji) {
    const input = document.getElementById('input-mensaje-chat');
    if (!input) return;

    const start = input.selectionStart || input.value.length;
    const end = input.selectionEnd || input.value.length;
    const textoPrevio = input.value;

    input.value = textoPrevio.substring(0, start) + emoji + textoPrevio.substring(end);
    
    input.focus();
    input.setSelectionRange(start + emoji.length, start + emoji.length);
};

document.addEventListener('click', function(event) {
    const menu = document.getElementById('menu-emojis-chat');
    const btn = document.getElementById('btn-toggle-emojis');
    if (menu && btn && !menu.contains(event.target) && !btn.contains(event.target)) {
        menu.style.display = 'none';
    }
});
})
// ==========================================
// 1. OBTENER LISTA DE AMIGOS ORDENADA POR PRIORIDAD
// ==========================================
window.obtenerAmigosOrdenadosPorPrioridad = function() {
    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};

    return (window.usuariosComunidad || []).slice().sort((a, b) => {
        let msgsA = todosChats[a.id] || [];
        let msgsB = todosChats[b.id] || [];

        let sinLeerA = msgsA.filter(m => m.emisor === 'amigo' && !m.leido).length;
        let sinLeerB = msgsB.filter(m => m.emisor === 'amigo' && !m.leido).length;

        // Prioridad 1: Quien tenga mensajes sin leer va arriba
        if (sinLeerB !== sinLeerA) return sinLeerB - sinLeerA;

        // Prioridad 2: El último que haya enviado mensaje va arriba
        let ultimoA = msgsA.length > 0 ? msgsA[msgsA.length - 1].id : 0;
        let ultimoB = msgsB.length > 0 ? msgsB[msgsB.length - 1].id : 0;

        return ultimoB - ultimoA;
    });
};

// ==========================================
// 2. RENDERIZAR BURBUJAS FLOTANTES EN PANTALLA
// ==========================================
window.actualizarBurbujasFlotantes = function() {
    const contenedor = document.getElementById('contenedor-burbujas-chat');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    let pendientes = [];

    // Buscar amigos que tengan mensajes no leídos
    Object.keys(todosChats).forEach(idAmigo => {
        let msgs = todosChats[idAmigo] || [];
        let sinLeer = msgs.filter(m => m.emisor === 'amigo' && !m.leido);

        if (sinLeer.length > 0) {
            let amigo = (window.usuariosComunidad || []).find(u => u.id == idAmigo);
            if (amigo) {
                let ultimoMsg = msgs[msgs.length - 1];
                pendientes.push({
                    amigo: amigo,
                    totalSinLeer: sinLeer.length,
                    timestamp: ultimoMsg ? ultimoMsg.id : 0
                });
            }
        }
    });

    // Ordenar de más reciente a más antiguo
    pendientes.sort((a, b) => b.timestamp - a.timestamp);

    // Máximo 3 burbujas flotantes
    let visibles = pendientes.slice(0, 3);
    let extra = pendientes.length - 3;

    // Indicador "+N" si hay más de 3 amigos escribiendo
    if (extra > 0) {
        const divMas = document.createElement('div');
        divMas.className = 'burbuja-amigo-flotante burbuja-mas-chats';
        divMas.innerHTML = `+${extra}`;
        divMas.title = `Tienes ${extra} conversaciones más sin leer`;
        divMas.onclick = () => {
            if (typeof window.abrirListaCompletaChats === 'function') {
                window.abrirListaCompletaChats();
            }
        };
        contenedor.appendChild(divMas);
    }

    // Dibujar las fotos de perfil flotantes
    visibles.forEach(item => {
        const div = document.createElement('div');
        div.className = 'burbuja-amigo-flotante';
        div.title = `Mensaje de ${item.amigo.nombre}`;
        const fotoSrc = item.amigo.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : 'https://cdn-icons-png.flaticon.com/512/149/149071.png');
        div.innerHTML = `
            <img src="${fotoSrc}" alt="${item.amigo.nombre}">
            <span class="badge-burbuja-chat">${item.totalSinLeer}</span>
        `;
        div.onclick = () => {
            if (typeof window.abrirConversacionChat === 'function') {
                window.abrirConversacionChat(item.amigo.id);
            }
        };
        contenedor.appendChild(div);
    });
};

// ==========================================
// MÓDULO DE ADMINISTRACIÓN Y MODERACIÓN INTEGRADO
// ==========================================

// SISTEMA ÚNICO DE NOTIFICACIONES AL USUARIO DESDE SOPORTE
window.notificarUsuarioSoporte = function(idUsuario, mensaje) {
    if (!idUsuario) return;
    let notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones_usuario')) || {};
    const claveUsuario = String(idUsuario);

    if (!notificaciones[claveUsuario]) {
        notificaciones[claveUsuario] = [];
    }

    notificaciones[claveUsuario].unshift({
        idNotif: Date.now(),
        mensaje: mensaje,
        fecha: new Date().toLocaleDateString('es-ES'),
        leida: false
    });

    localStorage.setItem('foca_notificaciones_usuario', JSON.stringify(notificaciones));
    
    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
};

// 1. REGISTRAR UNA NUEVA DENUNCIA (Desde los 3 puntos de las publicaciones)
window.reportarPublicacion = function(idPublicacion, idAutor, nombreAutor) {
    const motivo = prompt(`🚨 Denunciar contenido de ${nombreAutor}:\n\nEscribe el motivo de la denuncia (ej: Contenido inapropiado, Spam, Acoso):`);
    
    if (!motivo || !motivo.trim()) return;

    let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
    
    if (denuncias.some(d => d.idPublicacion === idPublicacion)) {
        alert("⚠️ Esta publicación ya ha sido denunciada y está en revisión por el administrador.");
        return;
    }

    const perfilActivo = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : { id: 'anon' };

    const nuevaDenuncia = {
        idDenuncia: Date.now(),
        idPublicacion: idPublicacion,
        idAutor: idAutor,
        nombreAutor: nombreAutor,
        idDenunciante: perfilActivo.id,
        motivo: motivo.trim(),
        fecha: new Date().toLocaleDateString('es-ES')
    };

    denuncias.push(nuevaDenuncia);
    localStorage.setItem('foca_denuncias_pendientes', JSON.stringify(denuncias));

    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }

    alert("✅ Gracias por tu reporte. El administrador revisará el contenido a la brevedad.");
};

// 2. ENVIAR REPORTE DE PROBLEMA TÉCNICO (Desde el botón de Ayuda)
// ==========================================
// PARTE 2: GESTIÓN DE REPORTES Y PANEL DE ADMINISTRACIÓN
// ==========================================

// 1. BORRAR CONTENIDO ESPECÍFICO (POST O COMENTARIO)
window.adminEliminarContenidoFisico = function(idPublicacion, idComentario = null) {
    let publicaciones = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];

    if (idComentario) {
        publicaciones.forEach(p => {
            if (p.comentarios) {
                p.comentarios = p.comentarios.filter(c => (typeof c === 'object' ? c.id != idComentario : true));
            }
        });
    } else if (idPublicacion) {
        publicaciones = publicaciones.filter(p => p.id != idPublicacion);
    }

    localStorage.setItem('foca_publicaciones', JSON.stringify(publicaciones));
};

// 2. ACCIONES DEL PANEL ADMINISTRADOR
window.adminAccionBorrarContenido = function(idItem, esDenuncia) {
    if (!confirm("¿Estás seguro de eliminar únicamente el contenido reportado?")) return;

    if (esDenuncia) {
        let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
        const d = denuncias.find(item => item.idDenuncia === idItem);
        if (d) {
            window.adminEliminarContenidoFisico(d.idPublicacion);
            if (d.idAutor && typeof window.notificarUsuarioSoporte === 'function') {
                window.notificarUsuarioSoporte(d.idAutor, '⚠️ Tu publicación fue eliminada por la administración por no cumplir las normas.');
            }
            denuncias = denuncias.filter(item => item.idDenuncia !== idItem);
            localStorage.setItem('foca_denuncias_pendientes', JSON.stringify(denuncias));
        }
    } else {
        let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
        const r = reportes.find(item => item.idReporte === idItem);
        if (r) {
            window.adminEliminarContenidoFisico(r.idPublicacion, r.idComentario || null);
            if (r.idUsuario && typeof window.notificarUsuarioSoporte === 'function') {
                window.notificarUsuarioSoporte(r.idUsuario, '⚠️ Tu contenido reportado fue eliminado por la administración.');
            }
            reportes = reportes.filter(item => item.idReporte !== idItem);
            localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));
        }
    }

    alert('🗑️ Contenido eliminado con éxito.');
    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
    window.abrirPanelAdmin();
};

window.adminAccionSancionarUsuario = function(idItem, esDenuncia, idUsuario, nombreUsuario) {
    const diasInput = prompt(`¿Cuántos días deseas sancionar a ${nombreUsuario || 'este usuario'}?`, "7");
    if (diasInput === null) return;

    const dias = parseInt(diasInput, 10);
    if (isNaN(dias) || dias <= 0) {
        alert("Ingresa un número entero de días válido.");
        return;
    }

    let sanciones = JSON.parse(localStorage.getItem('foca_sanciones')) || {};
    sanciones[idUsuario] = Date.now() + (dias * 24 * 60 * 60 * 1000);
    localStorage.setItem('foca_sanciones', JSON.stringify(sanciones));

    if (esDenuncia) {
        let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
        const d = denuncias.find(item => item.idDenuncia === idItem);
        if (d) window.adminEliminarContenidoFisico(d.idPublicacion);
        denuncias = denuncias.filter(item => item.idDenuncia !== idItem);
        localStorage.setItem('foca_denuncias_pendientes', JSON.stringify(denuncias));
    } else {
        let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
        const r = reportes.find(item => item.idReporte === idItem);
        if (r) window.adminEliminarContenidoFisico(r.idPublicacion, r.idComentario || null);
        reportes = reportes.filter(item => item.idReporte !== idItem);
        localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));
    }

    if (typeof window.notificarUsuarioSoporte === 'function') {
        window.notificarUsuarioSoporte(idUsuario, `🚫 Tu cuenta ha sido suspendida por ${dias} día(s) debido a una infracción comunitaria.`);
    }
    alert(`🚫 Usuario ${nombreUsuario || ''} sancionado por ${dias} día(s) y contenido borrado.`);

    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
    window.abrirPanelAdmin();
};

window.adminAccionEnviarGuia = function(idItem, esDenuncia, idUsuario) {
    const textoGuia = prompt(
        "Escribe la guía o recomendación oficial de soporte:",
        "Hola. Te recordamos consultar en Ajustes > Ayuda las pautas de convivencia comunitaria."
    );

    if (!textoGuia) return;

    if (idUsuario && typeof window.notificarUsuarioSoporte === 'function') {
        window.notificarUsuarioSoporte(idUsuario, `📖 Soporte FOCA: ${textoGuia}`);
    }

    window.adminAccionRechazarDenuncia(idItem, esDenuncia, null, true);
};

window.adminAccionRechazarDenuncia = function(idItem, esDenuncia, idDenunciante = null, esSilencioso = false) {
    if (!esSilencioso) {
        if (!confirm("¿Deseas rechazar este reporte/denuncia?")) return;

        if (idDenunciante && typeof window.notificarUsuarioSoporte === 'function') {
            window.notificarUsuarioSoporte(
                idDenunciante,
                'ℹ️ Soporte FOCA: Hemos revisado tu reporte. El contenido evaluado no cumple con los requerimientos de infracción para ser eliminado o sancionado.'
            );
        }
    }

    if (esDenuncia) {
        let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
        denuncias = denuncias.filter(d => d.idDenuncia !== idItem);
        localStorage.setItem('foca_denuncias_pendientes', JSON.stringify(denuncias));
    } else {
        let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
        reportes = reportes.filter(r => r.idReporte !== idItem);
        localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));
    }

    if (!esSilencioso) alert('❌ Denuncia desestimada e informe enviado al denunciante.');
    window.abrirPanelAdmin();
};

window.adminResponderSoporteTecnico = function(idReporte, tipoRespuesta) {
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    const r = reportes.find(item => item.idReporte === idReporte);
    if (!r) return;

    let mensajeNotif = "";
    if (tipoRespuesta === 'resuelto') {
        const solucion = prompt("Escribe una breve respuesta de solución al usuario (opcional):", "Hemos corregido el problema reportado. ¡Gracias por ayudarnos a mejorar!");
        if (solucion === null) return;
        mensajeNotif = `✅ Soporte FOCA: ${solucion}`;
    } else if (tipoRespuesta === 'guia') {
        const guia = prompt("Escribe las instrucciones de ayuda para el usuario:", "Por favor intenta recargar la página o verificar tu conexión en Ajustes > Ayuda.");
        if (guia === null) return;
        mensajeNotif = `📖 Soporte FOCA: ${guia}`;
    }

    if (r.idUsuario && mensajeNotif && typeof window.notificarUsuarioSoporte === 'function') {
        window.notificarUsuarioSoporte(r.idUsuario, mensajeNotif);
    }

    reportes = reportes.filter(item => item.idReporte !== idReporte);
    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    alert("✅ Respuesta enviada al usuario y caso de soporte cerrado.");
    window.abrirPanelAdmin();
};

// 3. RENDERIZADO DEL PANEL ADMIN DIVIDIDO
window.abrirPanelAdmin = function() {
    const modal = document.getElementById('modal-panel-admin');
    const contenedor = document.getElementById('lista-denuncias-admin');
    if (!modal || !contenedor) return;

    let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    let publicaciones = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];

    modal.style.display = 'flex';

    if (denuncias.length === 0 && reportes.length === 0) {
        contenedor.innerHTML = `
            <div style="text-align: center; padding: 30px; opacity: 0.85; color: #ffffff;">
                <p style="font-size: 18px; font-weight: bold; margin-bottom: 6px;">🎉 ¡Todo limpio!</p>
                <p style="font-size: 13px;">No hay denuncias de contenido ni reportes de soporte pendientes.</p>
            </div>
        `;
        if (typeof window.actualizarBadgeAdmin === 'function') window.actualizarBadgeAdmin();
        return;
    }

    let html = '';

    const estiloBtnBase = 'border: none !important; padding: 10px 12px !important; border-radius: 10px !important; font-weight: bold !important; cursor: pointer !important; font-size: 12px !important; display: flex !important; align-items: center !important; justify-content: center !important; gap: 6px !important; text-align: center !important; width: 100% !important; box-sizing: border-box !important;';
    const estiloBtnBorrar = `${estiloBtnBase} background: #dc3545 !important; color: #ffffff !important;`;
    const estiloBtnSancionar = `${estiloBtnBase} background: #8b0000 !important; color: #ffffff !important;`;
    const estiloBtnGuia = `${estiloBtnBase} background: #0066cc !important; color: #ffffff !important;`;
    const estiloBtnRechazar = `${estiloBtnBase} background: rgba(255, 255, 255, 0.15) !important; color: #ffffff !important; border: 1px solid rgba(255,255,255,0.2) !important;`;
    const estiloBtnResueltoTecnico = `${estiloBtnBase} background: #28a745 !important; color: #ffffff !important;`;

    // SECCIÓN 1: REPORTES DE ERRORES / TÉCNICOS
    const reportesTecnicos = reportes.filter(r => !r.idComentario);
    if (reportesTecnicos.length > 0) {
        html += `<h4 style="margin: 10px 0; color: #28a745; border-bottom: 2px solid #28a745; padding-bottom: 6px; font-size: 15px;">🛠️ Problemas Técnicos de la App (${reportesTecnicos.length})</h4>`;
        
        reportesTecnicos.forEach(r => {
            html += `
                <div style="border-left: 4px solid #28a745; background: rgba(40, 167, 69, 0.12); margin-bottom: 16px; padding: 16px; border-radius: 14px; color: #ffffff;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <strong style="font-size: 14px;">👤 Usuario: ${r.usuario || 'Usuario'}</strong>
                        <span style="font-size: 11px; opacity: 0.7;">${r.fecha || 'Reciente'}</span>
                    </div>
                    <p style="margin: 4px 0 12px 0; font-size: 13px; line-height: 1.4;"><strong>Descripción del fallo:</strong> ${r.texto || r.motivo || 'Sin detalle'}</p>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
                        <button style="${estiloBtnResueltoTecnico}" onclick="adminResponderSoporteTecnico(${r.idReporte}, 'resuelto')">
                            ✅ Resolver y Notificar
                        </button>
                        <button style="${estiloBtnGuia}" onclick="adminResponderSoporteTecnico(${r.idReporte}, 'guia')">
                            📖 Enviar Instrucciones
                        </button>
                    </div>
                </div>
            `;
        });
    }

    // SECCIÓN 2: MODERACIÓN DE COMENTARIOS REPORTADOS
    const reportesComentarios = reportes.filter(r => r.idComentario);
    if (reportesComentarios.length > 0) {
        html += `<h4 style="margin: 20px 0 10px 0; color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 6px; font-size: 15px;">💬 Comentarios Reportados (${reportesComentarios.length})</h4>`;
        
        reportesComentarios.forEach(r => {
            let textoComentario = '<i>Comentario eliminado o no encontrado</i>';
            publicaciones.forEach(p => {
                if (p.comentarios) {
                    const com = p.comentarios.find(c => (typeof c === 'object' ? c.id == r.idComentario : false));
                    if (com) textoComentario = com.texto;
                }
            });

            html += `
                <div style="border-left: 4px solid #dc3545; background: rgba(220, 53, 69, 0.12); margin-bottom: 16px; padding: 16px; border-radius: 14px; color: #ffffff;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <strong style="font-size: 14px;">👤 Infractor: ${r.usuario || 'Usuario'}</strong>
                        <span style="font-size: 11px; opacity: 0.7;">${r.fecha || 'Reciente'}</span>
                    </div>
                    <p style="margin: 4px 0; font-size: 13px; opacity: 0.9;"><strong>Motivo:</strong> ${r.texto || r.motivo || 'Reporte de comentario'}</p>
                    
                    <div style="background: rgba(0, 0, 0, 0.35); border-left: 3px solid #dc3545; padding: 10px 12px; border-radius: 8px; margin: 8px 0 12px 0; font-size: 13px;">
                        <small style="opacity: 0.7; font-weight: bold; display: block; margin-bottom: 2px;">💬 Texto del comentario:</small>
                        <span>"${textoComentario}"</span>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
                        <button style="${estiloBtnBorrar}" onclick="adminAccionBorrarContenido(${r.idReporte}, false)">
                            🗑️ Borrar Comentario
                        </button>
                        <button style="${estiloBtnSancionar}" onclick="adminAccionSancionarUsuario(${r.idReporte}, false, '${r.idUsuario || ''}', '${r.usuario || ''}')">
                            🚫 Sancionar Usuario
                        </button>
                        <button style="${estiloBtnGuia}" onclick="adminAccionEnviarGuia(${r.idReporte}, false, '${r.idUsuario || ''}')">
                            📖 Enviar Guía
                        </button>
                        <button style="${estiloBtnRechazar}" onclick="adminAccionRechazarDenuncia(${r.idReporte}, false, '${r.idDenunciante || r.idUsuario || ''}')">
                            ❌ Rechazar
                        </button>
                    </div>
                </div>
            `;
        });
    }

    // SECCIÓN 3: MODERACIÓN DE PUBLICACIONES REPORTADAS
    if (denuncias.length > 0) {
        html += `<h4 style="margin: 20px 0 10px 0; color: #0066cc; border-bottom: 2px solid #0066cc; padding-bottom: 6px; font-size: 15px;">🚨 Denuncias de Publicaciones (${denuncias.length})</h4>`;
        
        denuncias.forEach(d => {
            const pub = publicaciones.find(p => p.id === d.idPublicacion);
            let textoPub = '<i>[Sin texto]</i>';
            let htmlMediaPreview = '';

            if (pub) {
                if (pub.texto) textoPub = pub.texto;
                if (pub.archivos && pub.archivos.length > 0) {
                    htmlMediaPreview = `<img src="${pub.archivos[0].media}" style="width: 100%; max-height: 160px; object-fit: cover; border-radius: 8px; margin-top: 8px;">`;
                } else if (pub.media) {
                    htmlMediaPreview = `<img src="${pub.media}" style="width: 100%; max-height: 160px; object-fit: cover; border-radius: 8px; margin-top: 8px;">`;
                }
            } else {
                textoPub = '⚠️ <i>Publicación no disponible</i>';
            }

            html += `
                <div style="border-left: 4px solid #0066cc; background: rgba(0, 102, 204, 0.12); margin-bottom: 16px; padding: 16px; border-radius: 14px; color: #ffffff;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <strong style="font-size: 14px;">👤 Infractor: ${d.nombreAutor || 'Usuario'}</strong>
                        <span style="font-size: 11px; opacity: 0.7;">${d.fecha || 'Reciente'}</span>
                    </div>
                    <p style="margin: 4px 0 8px 0; font-size: 13px; color: #66b2ff;"><strong>Motivo:</strong> ${d.motivo || 'No especificado'}</p>
                    
                    <div style="background: rgba(0, 0, 0, 0.35); padding: 10px 12px; border-radius: 8px; font-size: 13px; margin-bottom: 12px;">
                        <small style="opacity: 0.7; font-weight: bold; display: block; margin-bottom: 2px;">📄 Publicación reportada:</small>
                        ${textoPub}
                        ${htmlMediaPreview}
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
                        <button style="${estiloBtnBorrar}" onclick="adminAccionBorrarContenido(${d.idDenuncia}, true)">
                            🗑️ Borrar Post
                        </button>
                        <button style="${estiloBtnSancionar}" onclick="adminAccionSancionarUsuario(${d.idDenuncia}, true, '${d.idAutor || ''}', '${d.nombreAutor || ''}')">
                            🚫 Sancionar Usuario
                        </button>
                        <button style="${estiloBtnGuia}" onclick="adminAccionEnviarGuia(${d.idDenuncia}, true, '${d.idAutor || ''}')">
                            📖 Enviar Guía
                        </button>
                        <button style="${estiloBtnRechazar}" onclick="adminAccionRechazarDenuncia(${d.idDenuncia}, true, '${d.idDenunciante || ''}')">
                            ❌ Rechazar
                        </button>
                    </div>
                </div>
            `;
        });
    }

    contenedor.innerHTML = html;
    if (typeof window.actualizarBadgeAdmin === 'function') window.actualizarBadgeAdmin();
};

window.actualizarBadgeAdmin = function() {
    const badge = document.getElementById('badge-admin-denuncias');
    if (!badge) return;

    let denuncias = JSON.parse(localStorage.getItem('foca_denuncias_pendientes')) || [];
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    const total = denuncias.length + reportes.length;

    badge.textContent = total;
    badge.style.display = total > 0 ? 'inline-block' : 'none';
};

window.cerrarPanelAdmin = function() {
    const modal = document.getElementById('modal-panel-admin');
    if (modal) modal.style.display = 'none';
    if (typeof window.actualizarBadgeAdmin === 'function') window.actualizarBadgeAdmin();
};


// ==========================================
// ACCIONES INTERACTIVAS DENTRO DEL VISOR
// ==========================================
window.accMeGustaVisor = function(idPost, evento) {
    const e = evento || window.event;

    if (typeof window.dispararEfectoLike === 'function') {
        window.dispararEfectoLike(e);
    }

    if (typeof window.accMeGusta === 'function') {
        window.accMeGusta(idPost, e);
    }

    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.accNoMeGustaVisor = function(idPost) {
    if (typeof window.accNoMeGusta === 'function') {
        window.accNoMeGusta(idPost);
    }
    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.accComentarVisor = function(idPost) {
    if (typeof window.accComentar === 'function') {
        window.accComentar(idPost);
    }
    if (typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }
};

window.ampliarFotoPerfil = function(urlFoto, nombreUsuario = 'Foto de perfil') {
    if (!urlFoto) return;

    let modal = document.getElementById('modal-visor-perfil');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-visor-perfil';
        modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px); z-index: 9999999; display: flex; align-items: center; justify-content: center; cursor: pointer;';
        
        modal.onclick = () => {
            modal.style.display = 'none';
        };
        
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div style="position: relative; max-width: 90vw; max-height: 90vh; text-align: center;" onclick="event.stopPropagation()">
            <img src="${urlFoto}" style="max-width: 80vw; max-height: 75vh; border-radius: 50%; border: 4px solid white; box-shadow: 0 12px 35px rgba(0, 0, 0, 0.6); object-fit: cover;">
            <p style="color: white; margin-top: 15px; font-weight: bold; font-size: 18px;">${nombreUsuario}</p>
            <button onclick="document.getElementById('modal-visor-perfil').style.display='none'" style="position: absolute; top: -10px; right: -10px; background: #ffffff; color: #000; border: none; width: 32px; height: 32px; border-radius: 50%; font-weight: bold; cursor: pointer; box-shadow: 0 4px 10px rgba(0,0,0,0.3);">✕</button>
        </div>
    `;

    modal.style.display = 'flex';
};

window.establecerComoFotoPerfil = function(urlNuevaFoto) {
    let usuario = window.usuarioActual || JSON.parse(localStorage.getItem('foca_usuario_activo'));
    
    if (!usuario) {
        alert("⚠️ No se pudo actualizar la foto.");
        return;
    }

    usuario.foto = urlNuevaFoto;
    localStorage.setItem('foca_usuario_activo', JSON.stringify(usuario));
    window.usuarioActual = usuario;

    const imgPerfil = document.getElementById('foto-usuario');
    if (imgPerfil) {
        imgPerfil.src = urlNuevaFoto;
    }

    if (typeof window.actualizarVistaEnVivo === 'function') {
        window.actualizarVistaEnVivo();
    } else if (typeof window.renderizarPublicaciones === 'function') {
        window.renderizarPublicaciones();
    }

    alert("✅ ¡Tu foto de perfil ha sido actualizada!");
    
    const modalVisor = document.getElementById('modal-visor-perfil');
    if (modalVisor) modalVisor.style.display = 'none';
};

window.quitarFotoPerfil = function() {
    if (!confirm("¿Quieres eliminar tu foto de perfil y volver a la imagen por defecto?")) return;

    const fotoPorDefecto = "https://cdn-icons-png.flaticon.com/512/149/149071.png";

    const imgPerfil = document.getElementById('foto-usuario');
    if (imgPerfil) {
        imgPerfil.src = fotoPorDefecto;
    }

    let perfil = JSON.parse(localStorage.getItem('foca_perfil')) || {};
    perfil.foto = fotoPorDefecto;
    localStorage.setItem('foca_perfil', JSON.stringify(perfil));

    let usuarioActivo = JSON.parse(localStorage.getItem('foca_usuario_activo'));
    if (usuarioActivo) {
        usuarioActivo.foto = fotoPorDefecto;
        localStorage.setItem('foca_usuario_activo', JSON.stringify(usuarioActivo));
    }

    alert("✅ Foto de perfil restaurada.");
};

window.menuOpcionesFotoAlbum = function(idFoto) {
    if (typeof window.abrirVisorImagen === 'function') {
        window.abrirVisorImagen(idFoto, true);
    }
};

// MODERACIÓN DE COMENTARIOS OFENSIVOS
window.reportarComentarioOffensivo = function(idPost, idComentario, nombreUsuario, textoComentario) {
    const motivo = prompt(`🚨 Denunciar comentario de ${nombreUsuario}:\n\nEscribe el motivo del reporte (ej. Insultos, Spam, Contenido inapropiado):`);
    if (!motivo || motivo.trim() === '') return;

    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    let perfil = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : { nombre: 'Usuario' };

    reportes.unshift({
        idReporte: Date.now(),
        tipo: 'comentario',
        idPost: idPost,
        idComentario: idComentario,
        nombreReportado: nombreUsuario,
        textoDenunciado: textoComentario,
        reportadoPor: perfil.nombre || 'Usuario',
        motivo: motivo.trim(),
        estado: 'pendiente',
        fecha: new Date().toLocaleDateString('es-ES')
    });

    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }

    alert('✅ El comentario ha sido reportado a la administración para su revisión.');
};

window.eliminarComentarioDenunciado = function(idReporte, idPost, idComentario) {
    if (!confirm('¿Estás seguro de que deseas eliminar este comentario de la publicación?')) return;

    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post && post.comentarios) {
        post.comentarios = post.comentarios.filter(c => {
            if (typeof c === 'object') return c.id != idComentario;
            return true;
        });
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
    }

    window.desestimarReporteAdmin(idReporte, false);

    if (typeof window.renderizarPublicaciones === 'function') window.renderizarPublicaciones();
    if (typeof window.renderizarPublicacionesNoticias === 'function') window.renderizarPublicacionesNoticias();
    if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
        window.renderizarFotoEnVisor();
    }

    alert('✅ Comentario eliminado correctamente.');
};

window.desestimarReporteAdmin = function(idReporte, mostrarAlerta = true) {
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    reportes = reportes.filter(r => r.idReporte !== idReporte);
    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    window.abrirPanelAdmin();
    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }

    if (mostrarAlerta) {
        alert('✅ Reporte desestimado.');
    }
};

window.abrirListaBloqueados = function() {
    let bloqueados = JSON.parse(localStorage.getItem('foca_bloqueados')) || {};
    const idsBloqueados = Object.keys(bloqueados).filter(id => bloqueados[id] === true);

    if (idsBloqueados.length === 0) {
        if (typeof window.mostrarModalInfo === 'function') {
            window.mostrarModalInfo(
                '🚫 Usuarios Bloqueados',
                '<p style="text-align: center; padding: 20px; opacity: 0.85; font-weight: 500;">No tienes a ningún usuario bloqueado actualmente.</p>'
            );
        } else {
            alert("ℹ️ No tienes a ningún usuario bloqueado actualmente.");
        }
        return;
    }

    let htmlBloqueados = '<div class="lista-bloqueados-contenedor">';

    idsBloqueados.forEach(id => {
        const usuario = (window.usuariosComunidad || []).find(u => u.id == id) || { 
            nombre: `Usuario #${id}`, 
            foto: 'https://cdn-icons-png.flaticon.com/512/149/149071.png' 
        };

        htmlBloqueados += `
            <div class="tarjeta-usuario-bloqueado">
                <div class="info-usuario-bloqueado">
                    <img src="${usuario.foto}" class="foto-usuario-bloqueado" alt="${usuario.nombre}">
                    <span class="nombre-usuario-bloqueado">${usuario.nombre}</span>
                </div>
                <button onclick="desbloquearUsuario('${id}')" class="btn-desbloquear-usuario">
                    🔓 Desbloquear
                </button>
            </div>
        `;
    });

    htmlBloqueados += '</div>';

    if (typeof window.mostrarModalInfo === 'function') {
        window.mostrarModalInfo('🚫 Usuarios Bloqueados', htmlBloqueados);
    } else if (typeof window.mostrarModalInfoGlobal === 'function') {
        window.mostrarModalInfoGlobal('🚫 Usuarios Bloqueados', htmlBloqueados);
    }
};

window.desbloquearUsuario = function(idAmigo) {
    let bloqueados = JSON.parse(localStorage.getItem('foca_bloqueados')) || {};
    const claveId = String(idAmigo);

    if (!bloqueados[claveId]) {
        alert("ℹ️ El usuario ya no se encuentra bloqueado.");
        return;
    }

    delete bloqueados[claveId];
    localStorage.setItem('foca_bloqueados', JSON.stringify(bloqueados));

    alert("✅ Proceso exitoso: Usuario desbloqueado correctamente.");

    const tarjeta = document.querySelector(`.btn-desbloquear-usuario[onclick*="${idAmigo}"]`)?.closest('.tarjeta-usuario-bloqueado');
    if (tarjeta) {
        tarjeta.remove();
    }

    if (typeof window.renderizarListaAmigosChat === 'function') {
        window.renderizarListaAmigosChat();
    }
    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }
};

window.enviarReporteCentroAyuda = function(textoReporte) {
    // 1. Si no recibe texto directo, intenta capturarlo del textarea de tu modal/HTML
    let texto = textoReporte;
    if (!texto || typeof texto !== 'string' || texto.trim() === '') {
        const inputHTML = document.getElementById('texto-reporte-ayuda-input') || 
                          document.getElementById('texto-reporte-tecnico') ||
                          document.getElementById('input-reporte-problema');
        if (inputHTML) {
            texto = inputHTML.value;
        }
    }

    // Validación
    if (!texto || texto.trim() === '') {
        alert("⚠️ Por favor escribe una descripción del problema antes de enviar.");
        return;
    }

    // 2. Obtener perfil activo de forma segura
    let perfil = typeof window.obtenerPerfilActivo === 'function' 
        ? window.obtenerPerfilActivo() 
        : (JSON.parse(localStorage.getItem('foca_perfil')) || JSON.parse(localStorage.getItem('foca_usuario_activo')) || { id: Date.now(), nombre: 'Usuario FOCA' });

    // 3. Guardar en localStorage
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    const idReporte = Date.now();

    reportes.unshift({
        idReporte: idReporte,
        idUsuario: perfil.id || Date.now(),
        usuario: perfil.nombre || 'Usuario FOCA',
        texto: texto.trim(),
        estado: 'en_proceso',
        fecha: new Date().toLocaleDateString('es-ES')
    });

    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    // 4. Notificar y actualizar UI
    if (typeof window.notificarUsuarioSoporte === 'function') {
        window.notificarUsuarioSoporte(perfil.id, '🛠️ Soporte FOCA: Hemos recibido tu reporte. Estamos trabajando en ello.');
    }

    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }

    // Limpiar input en pantalla si existe
    const inputHTML = document.getElementById('texto-reporte-ayuda-input') || 
                      document.getElementById('texto-reporte-tecnico') ||
                      document.getElementById('input-reporte-problema');
    if (inputHTML) inputHTML.value = '';

    // Cerrar modal si existe
    const modalAyuda = document.getElementById('modal-centro-ayuda-foca') || document.getElementById('modal-info');
    if (modalAyuda) modalAyuda.style.display = 'none';

    alert('✅ Tu reporte ha sido enviado. Recibirás actualizaciones en tu bandeja de notificaciones.');
};

// ANIMACIÓN DE PARTICULAS EXPLOSIVAS AL DAR ME GUSTA
window.dispararEfectoLike = function(evento) {
    const e = evento || window.event;
    let posX = window.innerWidth / 2;
    let posY = window.innerHeight / 2;

    if (e && e.clientX && e.clientY) {
        posX = e.clientX;
        posY = e.clientY;
    } else if (e && e.target) {
        const rect = e.target.getBoundingClientRect();
        posX = rect.left + rect.width / 2;
        posY = rect.top + rect.height / 2;
    }

    const iconos = ['👍', '💙', '✨', '⭐', '🔥'];

    for (let i = 0; i < 10; i++) {
        const particula = document.createElement('span');
        particula.className = 'particula-like';
        particula.textContent = iconos[Math.floor(Math.random() * iconos.length)];

        const angulo = Math.random() * Math.PI * 2;
        const distancia = 50 + Math.random() * 70;
        const dx = `${Math.cos(angulo) * distancia}px`;
        const dy = `${Math.sin(angulo) * distancia - 30}px`;
        const rot = `${(Math.random() - 0.5) * 360}deg`;

        particula.style.left = `${posX}px`;
        particula.style.top = `${posY}px`;
        particula.style.setProperty('--dx', dx);
        particula.style.setProperty('--dy', dy);
        particula.style.setProperty('--rot', rot);

        document.body.appendChild(particula);

        setTimeout(() => particula.remove(), 750);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (typeof window.actualizarBadgeAdmin === 'function') {
        window.actualizarBadgeAdmin();
    }
    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
});
// ==========================================
// INTERACTIVIDAD EN RESPUESTAS DE COMENTARIOS
// ==========================================

window.accMeGustaRespuesta = function(idPost, idComentario, idRespuesta, evento) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post && post.comentarios) {
        let com = post.comentarios.find(c => typeof c === 'object' && c.id == idComentario);
        if (com && com.respuestas) {
            let resp = com.respuestas.find(r => r.id == idRespuesta);
            if (resp) {
                if (resp.miVoto === 'like') {
                    resp.likes = Math.max(0, (resp.likes || 0) - 1);
                    resp.miVoto = null;
                } else {
                    if (resp.miVoto === 'dislike') {
                        resp.dislikes = Math.max(0, (resp.dislikes || 0) - 1);
                    }
                    resp.likes = (resp.likes || 0) + 1;
                    resp.miVoto = 'like';

                    if (typeof window.dispararEfectoLike === 'function') {
                        window.dispararEfectoLike(evento || window.event);
                    }
                }

                localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

                if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
                if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                    window.renderizarFotoEnVisor();
                }
            }
        }
    }
};

window.accNoMeGustaRespuesta = function(idPost, idComentario, idRespuesta) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);

    if (post && post.comentarios) {
        let com = post.comentarios.find(c => typeof c === 'object' && c.id == idComentario);
        if (com && com.respuestas) {
            let resp = com.respuestas.find(r => r.id == idRespuesta);
            if (resp) {
                if (resp.miVoto === 'dislike') {
                    resp.dislikes = Math.max(0, (resp.dislikes || 0) - 1);
                    resp.miVoto = null;
                } else {
                    if (resp.miVoto === 'like') {
                        resp.likes = Math.max(0, (resp.likes || 0) - 1);
                    }
                    resp.dislikes = (resp.dislikes || 0) + 1;
                    resp.miVoto = 'dislike';
                }

                localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

                if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
                if (document.getElementById('visor-pantalla-completa') && typeof window.renderizarFotoEnVisor === 'function') {
                    window.renderizarFotoEnVisor();
                }
            }
        }
    }
};

// ==========================================
// REACCIÓN ME GUSTA (CON NOTIFICACIÓN Y CONFETI)
// ==========================================
window.accMeGusta = function(idPost, evento) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);
    if (!post) return;

    if (post.miVoto === 'like') {
        post.miVoto = null;
        post.likes = Math.max(0, (post.likes || 1) - 1);
    } else {
        if (post.miVoto === 'dislike') {
            post.dislikes = Math.max(0, (post.dislikes || 1) - 1);
        }
        post.miVoto = 'like';
        post.likes = (post.likes || 0) + 1;

        if (typeof window.dispararEfectoLike === 'function') {
            window.dispararEfectoLike(evento || window.event);
        }

        if (typeof window.registrarNotificacion === 'function') {
            window.registrarNotificacion(`👍 Recibiste un Me gusta en tu publicación`, idPost, post.usuarioId || post.idUsuario);
        }
    }

    localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
    if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
};

// ==========================================
// REACCIÓN NO ME GUSTA (CON NOTIFICACIÓN)
// ==========================================
window.accNoMeGusta = function(idPost) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let post = posts.find(p => p.id == idPost);
    if (!post) return;

    if (post.miVoto === 'dislike') {
        post.miVoto = null;
        post.dislikes = Math.max(0, (post.dislikes || 1) - 1);
    } else {
        if (post.miVoto === 'like') {
            post.likes = Math.max(0, (post.likes || 1) - 1);
        }
        post.miVoto = 'dislike';
        post.dislikes = (post.dislikes || 0) + 1;

        if (typeof window.registrarNotificacion === 'function') {
            window.registrarNotificacion(`👎 A alguien no le gustó tu publicación`, idPost, post.usuarioId || post.idUsuario);
        }
    }

    localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

    if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
    if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
};

window.confirmarCompartirPost = function(idPostOriginal) {
    let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    let postOriginal = posts.find(p => p.id == idPostOriginal);
    
    if (!postOriginal) return;

    const inputPensamiento = document.getElementById('input-pensamiento-compartir');
    const comentarioPropio = inputPensamiento ? inputPensamiento.value.trim() : '';

    const perfilActual = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : (JSON.parse(localStorage.getItem('foca_perfil')) || {});
    const nombreUsuarioActual = perfilActual.nombre || 'Usuario FOCA';
    const fotoUsuarioActual = perfilActual.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300');

    const nuevoPostCompartido = {
        id: Date.now(),
        nombreUsuario: nombreUsuarioActual,
        fotoUsuario: fotoUsuarioActual,
        fecha: 'Hace un momento',
        texto: comentarioPropio,
        subtitulo: '🔁 Recompartió una publicación',
        likes: 0,
        dislikes: 0,
        miVoto: null,
        comentarios: [],
        postCitado: {
            id: postOriginal.id,
            nombreUsuario: postOriginal.nombreUsuario,
            fotoUsuario: postOriginal.fotoUsuario,
            fecha: postOriginal.fecha,
            texto: postOriginal.texto,
            archivos: postOriginal.archivos || null,
            media: postOriginal.media || null
        }
    };

    posts.unshift(nuevoPostCompartido);
    localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

    if (typeof window.registrarNotificacion === 'function') {
        window.registrarNotificacion(`🔁 Compartió tu publicación`, idPostOriginal, postOriginal.usuarioId || postOriginal.idUsuario);
    }

    const modal = document.getElementById('modal-compartir-post');
    if (modal) modal.style.display = 'none';

    if (typeof window.actualizarVistaEnVivo === 'function') {
        window.actualizarVistaEnVivo();
    }
};

// ==========================================
// ELIMINAR UN CHAT INDIVIDUAL
// ==========================================
window.eliminarChatIndividual = function(idContacto, nombreContacto = 'este usuario', evento) {
    if (evento) evento.stopPropagation();

    const confirmar = confirm(`¿Estás seguro de que deseas eliminar la conversación con ${nombreContacto}? Esta acción no se puede deshacer.`);
    if (!confirmar) return;

    let todosChats = JSON.parse(localStorage.getItem('foca_chats')) || {};
    delete todosChats[idContacto];
    delete todosChats[String(idContacto)];
    delete todosChats[Number(idContacto)];
    localStorage.setItem('foca_chats', JSON.stringify(todosChats));

    if (window.amigoChatActivo && String(window.amigoChatActivo.id) === String(idContacto)) {
        const contenedorMensajes = document.getElementById('contenedor-mensajes-chat');
        if (contenedorMensajes) {
            contenedorMensajes.innerHTML = `<p style="text-align: center; font-size: 13px; margin-top: 20px; opacity: 0.8; color: #fff;">Conversación eliminada con ${nombreContacto} 👋</p>`;
        }
    }

    if (typeof window.renderizarListaAmigosChat === 'function') {
        window.renderizarListaAmigosChat();
    }
    if (typeof window.actualizarBurbujasFlotantes === 'function') {
        window.actualizarBurbujasFlotantes();
    }
};

// CAPTURADOR GLOBAL PARA BOTONES DE BORRAR CHAT DELEGADOS
document.addEventListener('click', function(e) {
    const botonPapelera = e.target.closest('.btn-borrar-chat-indiv');
    if (!botonPapelera) return;

    e.preventDefault();
    e.stopPropagation();

    const idAmigo = botonPapelera.getAttribute('data-id-amigo');
    const nombreAmigo = botonPapelera.getAttribute('data-nombre-amigo') || 'este amigo';

    if (idAmigo) {
        window.eliminarChatIndividual(idAmigo, nombreAmigo, e);
    }
});

// ==========================================
// PANEL DE ADMINISTRACIÓN - ACCIONES UNIFICADAS
// ==========================================

window.adminAprobarYBorrar = function(idReporte, idContenido, tipoContenido, idUsuarioAutor, sancionarUsuario = false) {
    if (!confirm(`¿Deseas eliminar este ${tipoContenido}${sancionarUsuario ? ' y sancionar al usuario' : ''}?`)) return;

    if (tipoContenido === 'comentario') {
        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        posts.forEach(post => {
            if (post.comentarios) {
                post.comentarios = post.comentarios.filter(c => (typeof c === 'object' ? c.id != idContenido : true));
            }
        });
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
    } else {
        let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
        posts = posts.filter(p => p.id != idContenido);
        localStorage.setItem('foca_publicaciones', JSON.stringify(posts));
    }

    if (sancionarUsuario && idUsuarioAutor) {
        let bloqueadosAdmin = JSON.parse(localStorage.getItem('foca_usuarios_sancionados')) || [];
        if (!bloqueadosAdmin.includes(idUsuarioAutor)) {
            bloqueadosAdmin.push(idUsuarioAutor);
            localStorage.setItem('foca_usuarios_sancionados', JSON.stringify(bloqueadosAdmin));
        }
    }

    if (typeof window.notificarUsuarioSoporte === 'function' && idUsuarioAutor) {
        window.notificarUsuarioSoporte(
            idUsuarioAutor,
            `⚠️ Tu ${tipoContenido} ha sido eliminado por incumplir las normas de la comunidad.`
        );
    }

    window.adminResolverReporte(idReporte);
};

window.adminEnviarGuia = function(idReporte, idUsuarioAutor) {
    const mensajeGuia = prompt(
        "Escribe la guía o advertencia para el usuario:",
        "Hola. Te recordamos seguir nuestras normas de convivencia. Revisa la guía de la comunidad."
    );

    if (!mensajeGuia) return;

    if (typeof window.notificarUsuarioSoporte === 'function' && idUsuarioAutor) {
        window.notificarUsuarioSoporte(idUsuarioAutor, `📜 Guía de Ayuda de Soporte: ${mensajeGuia}`);
        alert("Guía enviada con éxito al usuario.");
    }

    window.adminResolverReporte(idReporte);
};

window.adminResolverReporte = function(idReporte) {
    let reportes = JSON.parse(localStorage.getItem('foca_reportes_sistema')) || [];
    reportes = reportes.filter(r => r.idReporte != idReporte && r.id != idReporte);
    localStorage.setItem('foca_reportes_sistema', JSON.stringify(reportes));

    if (typeof window.abrirPanelAdmin === 'function') {
        window.abrirPanelAdmin();
    }
};

// ==========================================
// CONTROL DEL MODAL DE AUTENTICACIÓN (LOGIN / REGISTRO)
// ==========================================

let modoAuthActual = 'login';

window.abrirModalAutenticacion = function() {
    const modal = document.getElementById('modal-autenticacion');
    if (modal) modal.style.display = 'flex';
};

window.cerrarModalAutenticacion = function() {
    const modal = document.getElementById('modal-autenticacion');
    if (modal) modal.style.display = 'none';
};

window.cambiarTabAuth = function(modo) {
    modoAuthActual = modo;
    const tabLogin = document.getElementById('tab-login');
    const tabRegistro = document.getElementById('tab-registro');
    const campoNombre = document.getElementById('grupo-campo-nombre');
    const btnSubmit = document.getElementById('btn-submit-auth');

    if (modo === 'registro') {
        if (tabRegistro) {
            tabRegistro.style.color = '#0066cc';
            tabRegistro.style.borderBottom = '2px solid #0066cc';
        }
        if (tabLogin) {
            tabLogin.style.color = 'rgba(255,255,255,0.5)';
            tabLogin.style.borderBottom = '2px solid transparent';
        }
        if (campoNombre) campoNombre.style.display = 'flex';
        if (btnSubmit) {
            btnSubmit.textContent = 'Crear Cuenta';
            btnSubmit.style.background = '#28a745';
        }
    } else {
        if (tabLogin) {
            tabLogin.style.color = '#0066cc';
            tabLogin.style.borderBottom = '2px solid #0066cc';
        }
        if (tabRegistro) {
            tabRegistro.style.color = 'rgba(255,255,255,0.5)';
            tabRegistro.style.borderBottom = '2px solid transparent';
        }
        if (campoNombre) campoNombre.style.display = 'none';
        if (btnSubmit) {
            btnSubmit.textContent = 'Iniciar Sesión';
            btnSubmit.style.background = '#0066cc';
        }
    }
};

window.procesarAutenticacion = function(evento) {
    if (evento) evento.preventDefault();

    const checkCaptcha = document.getElementById('auth-captcha');
    const esRobotVerificado = checkCaptcha ? checkCaptcha.checked : true;
    
    if (!esRobotVerificado) {
        alert("⚠️ Por favor marca la casilla 'No soy un robot' para continuar.");
        return;
    }

    const emailEl = document.getElementById('auth-email');
    const passwordEl = document.getElementById('auth-password');
    const nombreEl = document.getElementById('auth-nombre');

    const email = emailEl ? emailEl.value.trim() : '';
    const password = passwordEl ? passwordEl.value.trim() : '';
    const nombre = nombreEl ? nombreEl.value.trim() : '';

    if (modoAuthActual === 'registro') {
        alert(`🎉 Cuenta registrada exitosamente para ${nombre || email}. ¡Bienvenido a FOCA!`);
    } else {
        alert(`✅ Sesión iniciada correctamente como ${email}.`);
    }

    window.cerrarModalAutenticacion();
};

document.addEventListener('DOMContentLoaded', () => {
    const btnBarraSuperiorLogin = document.getElementById('btn-login-header') || document.querySelector('.btn-iniciar-sesion');
    if (btnBarraSuperiorLogin) {
        btnBarraSuperiorLogin.addEventListener('click', (e) => {
            e.preventDefault();
            window.abrirModalAutenticacion();
        });
    }
});

// ==========================================
// VISTA COMPLETA DE PERFIL VISITADO (TARJETA, GALERÍA Y POSTS)
// ==========================================
window.abrirMuroPersonalUsuario = function(idUsuario, datosUsuarioMock = {}) {
    const contenedorNoticias = document.getElementById('seccion-noticias') || document.querySelector('.feed-noticias');
    if (contenedorNoticias) contenedorNoticias.style.display = 'none';

    const usuarios = JSON.parse(localStorage.getItem('foca_usuarios')) || (window.usuariosComunidad || []);
    const publicaciones = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    
    const usuario = usuarios.find(u => u.id == idUsuario) || datosUsuarioMock || {
        nombre: 'Usuario de FOCA',
        foto: typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300',
        profesion: 'Miembro de la comunidad',
        bio: '¡Hola a todos! Bienvenidos a mi muro personal en FOCA.'
    };

    const postsDelUsuario = publicaciones.filter(p => p.idAutor == idUsuario || p.idUsuario == idUsuario || p.usuarioId == idUsuario || p.nombreUsuario === usuario.nombre);
    const fotosDelUsuario = postsDelUsuario.filter(p => p.media || (p.archivos && p.archivos.length > 0));

    let vistaMuro = document.getElementById('vista-muro-visitado');
    if (!vistaMuro) {
        vistaMuro = document.createElement('div');
        vistaMuro.id = 'vista-muro-visitado';
        vistaMuro.className = 'muro-personal-contenedor';
        vistaMuro.style.cssText = 'max-width: 680px; margin: 0 auto; padding: 16px; color: #fff;';
        
        const columnaPrincipal = document.querySelector('.columna-principal') || document.body;
        columnaPrincipal.appendChild(vistaMuro);
    }

    vistaMuro.style.display = 'block';

    let htmlGaleria = '';
    if (fotosDelUsuario.length > 0) {
        let fotosHTML = '';
        fotosDelUsuario.forEach(post => {
            const urlImg = post.media || (post.archivos && post.archivos[0] ? post.archivos[0].media : '');
            if (urlImg) {
                fotosHTML += `<img src="${urlImg}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 10px; cursor: pointer;" onclick="if(typeof abrirVisorImagen === 'function') abrirVisorImagen(${post.id}); else if(typeof ampliarFotoPerfil === 'function') ampliarFotoPerfil('${urlImg}', 'Galería');">`;
            }
        });
        htmlGaleria = `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 20px;">${fotosHTML}</div>`;
    } else {
        htmlGaleria = `<p style="font-size: 12.5px; opacity: 0.6; text-align: center; padding: 12px; background: rgba(125,125,125,0.05); border-radius: 10px; margin-bottom: 20px; color: #fff;">Sin fotos en la galería aún.</p>`;
    }

    let htmlPosts = '';
    if (postsDelUsuario.length > 0) {
        postsDelUsuario.forEach(post => {
            let mediaPreview = '';
            if (post.media) mediaPreview = `<img src="${post.media}" style="width: 100%; max-height: 250px; object-fit: cover; border-radius: 10px; margin-top: 10px;">`;
            
            htmlPosts += `
                <div style="background: rgba(125, 125, 125, 0.08); border: 1px solid rgba(125, 125, 125, 0.15); border-radius: 14px; padding: 16px; margin-bottom: 14px; color: #fff;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <img src="${usuario.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover;">
                        <div>
                            <strong style="font-size: 14px; display: block;">${usuario.nombre}</strong>
                            <small style="font-size: 11px; opacity: 0.6;">${post.fecha || 'Reciente'}</small>
                        </div>
                    </div>
                    <p style="font-size: 14px; line-height: 1.5; margin: 0;">${post.texto || ''}</p>
                    ${mediaPreview}
                </div>
            `;
        });
    } else {
        htmlPosts = `
            <div style="background: rgba(125, 125, 125, 0.06); border: 1px dashed rgba(125, 125, 125, 0.2); border-radius: 14px; padding: 24px; text-align: center; color: #fff;">
                <p style="font-size: 14px; font-weight: 500; margin-bottom: 4px;">💬 "${usuario.bio || '¡Hola a todos! Bienvenidos a mi muro personal en FOCA.'}"</p>
                <p style="font-size: 12px; opacity: 0.6; margin: 0;">Este usuario no tiene publicaciones de texto por el momento.</p>
            </div>
        `;
    }

    vistaMuro.innerHTML = `
        <div style="background: rgba(125, 125, 125, 0.08); border: 1px solid rgba(125, 125, 125, 0.15); border-radius: 16px; padding: 20px; text-align: center; margin-bottom: 20px; color: #fff;">
            <img src="${usuario.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 90px; height: 90px; border-radius: 50%; object-fit: cover; border: 3px solid #0066cc; margin-bottom: 10px;">
            <h3 style="margin: 0 0 4px 0; font-size: 18px;">${usuario.nombre}</h3>
            <p style="margin: 0 0 14px 0; font-size: 13px; opacity: 0.7;">${usuario.profesion || 'Miembro de FOCA'}</p>

            <div style="display: flex; gap: 10px; justify-content: center;">
                <button onclick="if(typeof enviarSolicitudAmistad === 'function') enviarSolicitudAmistad(${idUsuario})" style="padding: 9px 16px; background: #0066cc; color: white; border: none; border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer;">
                    ➕ Añadir Amigo
                </button>
                <button onclick="if(typeof abrirConversacionChat === 'function') abrirConversacionChat(${idUsuario}); else if(typeof abrirChatConUsuario === 'function') abrirChatConUsuario(${idUsuario});" style="padding: 9px 16px; background: rgba(125, 125, 125, 0.15); color: inherit; border: 1px solid rgba(125, 125, 125, 0.2); border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer;">
                    💬 Enviar Mensaje
                </button>
            </div>
        </div>

        <h4 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.2px; opacity: 0.8; margin-bottom: 10px; font-weight: 700; color: #fff;">🖼️ Galería de Fotos</h4>
        ${htmlGaleria}

        <h4 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.2px; opacity: 0.8; margin-bottom: 10px; font-weight: 700; color: #fff;">📌 Publicaciones en el Muro</h4>
        ${htmlPosts}
    `;
};

// ==========================================
// MÓDULO DE REELS / SHORTS (ADAPTATIVO PC / MÓVIL)
// ==========================================

const reelsDemo = [
    {
        id: 101,
        autor: "Carlos Dev",
        foto: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300",
        videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-tree-branches-in-the-breeze-1187-large.mp4",
        descripcion: "Probando los nuevos efectos visuales en FOCA 🚀🔥 #indie #buildinpublic",
        likes: 1420
    },
    {
        id: 102,
        autor: "Elena Remodelaciones",
        foto: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=300",
        videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-vertical-shot-of-a-neon-sign-at-night-42898-large.mp4",
        descripcion: "Diseñando el nuevo espacio 🎨 ¿Les gusta la combinación de colores?",
        likes: 980
    }
];

function asegurarModalReelsEnDOM() {
    let modal = document.getElementById('modal-reels-foca');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-reels-foca';
        modal.style.cssText = 'display: none; position: fixed; inset: 0; background: rgba(0, 0, 0, 0.92); backdrop-filter: blur(12px); z-index: 9999999; flex-direction: column; align-items: center; justify-content: center; overflow: hidden;';
        
        modal.innerHTML = `
            <!-- Botón Cerrar -->
            <button onclick="cerrarVisorReels()" style="position: absolute; top: 20px; right: 25px; z-index: 20; background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25); color: #fff; padding: 10px 18px; border-radius: 30px; font-weight: bold; font-size: 13px; cursor: pointer; backdrop-filter: blur(8px); transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                ✕ Cerrar
            </button>

            <!-- MARCO CONTENEDOR TIPO SMARTPHONE PARA PC -->
            <div id="contenedor-scroll-reels" style="width: 100%; max-width: 410px; height: 92vh; max-height: 820px; border-radius: 24px; overflow-y: scroll; scroll-snap-type: y mandatory; -webkit-overflow-scrolling: touch; box-shadow: 0 20px 50px rgba(0,0,0,0.8); border: 1px solid rgba(255,255,255,0.12); position: relative; background: #000;">
            </div>
        `;
        document.body.appendChild(modal);
    }
    return modal;
}

window.abrirVisorReels = function() {
    const modal = asegurarModalReelsEnDOM();
    const contenedor = document.getElementById('contenedor-scroll-reels');

    modal.style.display = 'flex';
    
    let htmlReels = '';
    reelsDemo.forEach(reel => {
        htmlReels += `
            <div style="width: 100%; height: 100%; min-height: 100%; scroll-snap-align: start; position: relative; background: #000; display: flex; align-items: center; justify-content: center; overflow: hidden;">
                <video src="${reel.videoUrl}" loop autoplay muted playsinline style="width: 100%; height: 100%; object-fit: cover;"></video>

                <!-- Sombra inferior para legibilidad -->
                <div style="position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.2) 30%, transparent 60%); pointer-events: none;"></div>

                <!-- Info Creador & Descripción -->
                <div style="position: absolute; bottom: 25px; left: 16px; right: 75px; color: #fff; z-index: 5; text-shadow: 0 2px 4px rgba(0,0,0,0.6);">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                        <img src="${reel.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #0066cc;">
                        <strong style="font-size: 14px;">${reel.autor}</strong>
                        <button style="background: #0066cc; color: white; border: none; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: bold; cursor: pointer;">Seguir</button>
                    </div>
                    <p style="font-size: 13px; line-height: 1.4; margin: 0; opacity: 0.95;">${reel.descripcion}</p>
                </div>

                <!-- Botonera Lateral Fija -->
                <div style="position: absolute; bottom: 30px; right: 14px; display: flex; flex-direction: column; gap: 16px; align-items: center; z-index: 5; color: #fff;">
                    <div style="display: flex; flex-direction: column; align-items: center;">
                        <button onclick="this.style.transform='scale(1.25)'; setTimeout(()=>this.style.transform='scale(1)',150);" style="background: rgba(255,255,255,0.15); border: none; color: white; width: 44px; height: 44px; border-radius: 50%; font-size: 20px; cursor: pointer; backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center;">
                            ❤️
                        </button>
                        <span style="font-size: 11px; font-weight: bold; margin-top: 4px;">${reel.likes}</span>
                    </div>

                    <div style="display: flex; flex-direction: column; align-items: center;">
                        <button style="background: rgba(255,255,255,0.15); border: none; color: white; width: 44px; height: 44px; border-radius: 50%; font-size: 20px; cursor: pointer; backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center;">
                            💬
                        </button>
                        <span style="font-size: 11px; font-weight: bold; margin-top: 4px;">42</span>
                    </div>
                    
                    <button style="background: rgba(255,255,255,0.15); border: none; color: white; width: 44px; height: 44px; border-radius: 50%; font-size: 18px; cursor: pointer; backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center;">
                        🔁
                    </button>
                </div>
            </div>
        `;
    });

    contenedor.innerHTML = htmlReels;
};

window.cerrarVisorReels = function() {
    const modal = document.getElementById('modal-reels-foca');
    if (modal) {
        modal.style.display = 'none';
        const videos = modal.querySelectorAll('video');
        videos.forEach(v => v.pause());
    }
};

document.addEventListener('DOMContentLoaded', asegurarModalReelsEnDOM);

// ==========================================
// MÓDULO DE HISTORIAS / STORIES (EFÍMERAS)
// ==========================================

const historiasDemo = [
    {
        id: 1,
        autor: "Elena Remodelaciones",
        foto: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=300",
        media: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=600",
        texto: "¡Avanzando con los nuevos acabados! 🏡✨",
        vistas: false
    },
    {
        id: 2,
        autor: "Carlos Dev",
        foto: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300",
        media: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=600",
        texto: "Noche de código duro en FOCA 💻🔥",
        vistas: false
    }
];

let indiceHistoriaActual = 0;
let temporizadorHistoria = null;

function renderizarCarruselHistorias() {
    const contenedor = document.getElementById('lista-historias-amigos');
    if (!contenedor) return;

    let html = '';
    historiasDemo.forEach((historia, index) => {
        const bordeGradiente = historia.vistas 
            ? 'background: rgba(125, 125, 125, 0.3);' 
            : 'background: linear-gradient(45deg, #0066cc, #ff007f, #7928ca);';

        html += `
            <div onclick="verHistoria(${index})" style="flex: 0 0 auto; text-align: center; cursor: pointer;">
                <div style="width: 66px; height: 66px; border-radius: 50%; padding: 3px; ${bordeGradiente} display: flex; align-items: center; justify-content: center;">
                    <img src="${historia.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid #1a1a1a;">
                </div>
                <span style="font-size: 11px; margin-top: 6px; display: block; opacity: 0.9; max-width: 66px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #fff;">${historia.autor.split(' ')[0]}</span>
            </div>
        `;
    });

    contenedor.innerHTML = html;
}

function asegurarModalHistoriasEnDOM() {
    let modal = document.getElementById('modal-visor-historias');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-visor-historias';
        modal.style.cssText = 'display: none; position: fixed; inset: 0; background: rgba(0, 0, 0, 0.94); backdrop-filter: blur(14px); z-index: 9999999; flex-direction: column; align-items: center; justify-content: center;';

        modal.innerHTML = `
            <div style="width: 100%; max-width: 410px; height: 90vh; max-height: 780px; border-radius: 20px; overflow: hidden; position: relative; background: #000; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(0,0,0,0.8);">
                <!-- Barra de Progreso Superior -->
                <div style="position: absolute; top: 12px; left: 12px; right: 12px; display: flex; gap: 4px; z-index: 10;">
                    <div style="flex: 1; height: 3px; background: rgba(255,255,255,0.3); border-radius: 2px; overflow: hidden;">
                        <div id="barra-progreso-historia" style="width: 0%; height: 100%; background: #ffffff; transition: width 0.1s linear;"></div>
                    </div>
                </div>

                <!-- Cabecera Creador -->
                <div style="position: absolute; top: 24px; left: 16px; right: 16px; display: flex; align-items: center; justify-content: space-between; z-index: 10; color: white;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <img id="historia-foto-autor" src="" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 1.5px solid #0066cc;">
                        <strong id="historia-nombre-autor" style="font-size: 14px; text-shadow: 0 1px 3px rgba(0,0,0,0.8);"></strong>
                    </div>
                    <button onclick="cerrarVisorHistoria()" style="background: rgba(255,255,255,0.2); border: none; color: white; width: 30px; height: 30px; border-radius: 50%; font-weight: bold; cursor: pointer;">✕</button>
                </div>

                <!-- Imagen de la Historia -->
                <img id="historia-imagen-media" src="" style="width: 100%; height: 100%; object-fit: cover;">
                <p id="historia-texto-overlay" style="position: absolute; bottom: 70px; left: 16px; right: 16px; color: white; font-size: 15px; font-weight: 500; text-shadow: 0 2px 4px rgba(0,0,0,0.8); text-align: center; margin: 0; z-index: 5;"></p>

                <!-- Zonas Táctiles de Navegación -->
                <div onclick="historiaAnterior()" style="position: absolute; top: 60px; bottom: 80px; left: 0; width: 35%; z-index: 4;"></div>
                <div onclick="siguienteHistoria()" style="position: absolute; top: 60px; bottom: 80px; right: 0; width: 65%; z-index: 4;"></div>

                <!-- Input Respuesta Rápida -->
                <div style="position: absolute; bottom: 14px; left: 14px; right: 14px; z-index: 10; display: flex; gap: 8px;">
                    <input type="text" placeholder="Responder a la historia..." style="flex: 1; background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25); border-radius: 20px; padding: 10px 16px; color: white; font-size: 13px; outline: none; backdrop-filter: blur(8px);">
                    <button style="background: #0066cc; border: none; color: white; padding: 0 16px; border-radius: 20px; font-weight: bold; cursor: pointer;">❤️</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    return modal;
}

window.verHistoria = function(index) {
    if (index < 0 || index >= historiasDemo.length) {
        cerrarVisorHistoria();
        return;
    }

    indiceHistoriaActual = index;
    const historia = historiasDemo[index];
    historia.vistas = true;
    renderizarCarruselHistorias();

    const modal = asegurarModalHistoriasEnDOM();
    document.getElementById('historia-foto-autor').src = historia.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '');
    document.getElementById('historia-nombre-autor').textContent = historia.autor;
    document.getElementById('historia-imagen-media').src = historia.media;
    document.getElementById('historia-texto-overlay').textContent = historia.texto || '';

    modal.style.display = 'flex';
    iniciarTemporizadorHistoria();
};

function iniciarTemporizadorHistoria() {
    clearInterval(temporizadorHistoria);
    const barra = document.getElementById('barra-progreso-historia');
    if (barra) barra.style.width = '0%';

    let progreso = 0;
    temporizadorHistoria = setInterval(() => {
        progreso += 2;
        if (barra) barra.style.width = progreso + '%';

        if (progreso >= 100) {
            clearInterval(temporizadorHistoria);
            siguienteHistoria();
        }
    }, 100);
}

window.siguienteHistoria = function() {
    if (indiceHistoriaActual + 1 < historiasDemo.length) {
        verHistoria(indiceHistoriaActual + 1);
    } else {
        cerrarVisorHistoria();
    }
};

window.historiaAnterior = function() {
    if (indiceHistoriaActual > 0) {
        verHistoria(indiceHistoriaActual - 1);
    }
};

window.cerrarVisorHistoria = function() {
    clearInterval(temporizadorHistoria);
    const modal = document.getElementById('modal-visor-historias');
    if (modal) modal.style.display = 'none';
};

window.abrirCreadorHistoria = function() {
    alert("📸 Próximamente: Podrás seleccionar una foto de tu galería o cámara para publicarla en tu Historia durante 24h.");
};

document.addEventListener('DOMContentLoaded', () => {
    asegurarModalHistoriasEnDOM();
    renderizarCarruselHistorias();
});

// ==========================================
// SISTEMA DE NOTIFICACIONES Y TOASTS
// ==========================================

function mostrarToastNotificacion(mensaje, emoji = '🔔') {
    let toast = document.getElementById('toast-foca-notif');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-foca-notif';
        toast.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #0066cc; color: white; padding: 12px 18px; border-radius: 14px; font-weight: bold; font-size: 13px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); z-index: 9999999; display: flex; align-items: center; gap: 10px; transform: translateY(-20px); opacity: 0; transition: all 0.3s ease; pointer-events: none;';
        document.body.appendChild(toast);
    }

    toast.innerHTML = `<span style="font-size: 18px;">${emoji}</span> <span>${mensaje}</span>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
    }, 3500);
}

// SELECCIÓN DE REACCIÓN
window.seleccionarReaccion = function(postId, tipoReaccion, evento) {
    if (evento) {
        evento.preventDefault();
        evento.stopPropagation();
    }

    const elemento = evento ? (evento.currentTarget || evento.target) : null;
    const tarjetaTarget = elemento ? elemento.closest('.tarjeta-creador') : null;
    
    const publicaciones = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
    const idx = publicaciones.findIndex(p => p.id == postId);
    
    if (idx !== -1) {
        const post = publicaciones[idx];
        let esNuevaReaccion = false;
        
        let reaccionAfectada = tipoReaccion;
        if (!reaccionAfectada) {
            reaccionAfectada = post.miVoto || 'love';
        }

        const mapaReacciones = (typeof REACCIONES_MAP !== 'undefined') ? REACCIONES_MAP : {
            'love': { emoji: '❤️', color: '#ff2d55' },
            'fire': { emoji: '🔥', color: '#ff9500' },
            'wow':  { emoji: '😮', color: '#ffcc00' },
            'haha': { emoji: '😂', color: '#ffcc00' },
            'clap': { emoji: '👏', color: '#34c759' }
        };

        const reaccionInfo = mapaReacciones[reaccionAfectada];

        if (post.miVoto === reaccionAfectada) {
            post.miVoto = null;
            post.likes = Math.max(0, (post.likes || 1) - 1);
        } else {
            if (!post.miVoto) post.likes = (post.likes || 0) + 1;
            post.miVoto = reaccionAfectada;
            esNuevaReaccion = true;
        }

        publicaciones[idx] = post;
        localStorage.setItem('foca_publicaciones', JSON.stringify(publicaciones));

        if (esNuevaReaccion) {
            const usuarioActual = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : (JSON.parse(localStorage.getItem('foca_usuario_activo')) || { nombre: 'Alguien' });
            
            if (typeof window.notificarUsuarioSoporte === 'function' && (post.usuarioId || post.idUsuario)) {
                window.notificarUsuarioSoporte(
                    post.usuarioId || post.idUsuario,
                    `reaccionó ${reaccionInfo ? reaccionInfo.emoji : '❤️'} a tu publicación`
                );
            }

            mostrarToastNotificacion(`Reaccionaste ${reaccionInfo ? reaccionInfo.emoji : '❤️'} a la publicación`, '✨');
        }

        if (tarjetaTarget) {
            const btnLike = tarjetaTarget.querySelector('.contenedor-reaccion-wrapper .btn-interaccion') || tarjetaTarget.querySelector('.btn-interaccion');
            const panel = tarjetaTarget.querySelector('.panel-reacciones-flotante');

            if (btnLike) {
                const reaccionActual = post.miVoto ? mapaReacciones[post.miVoto] : null;

                if (post.miVoto && reaccionActual) {
                    btnLike.innerHTML = `${reaccionActual.emoji} ${post.likes}`;
                    btnLike.style.cssText = `background: ${reaccionActual.color} !important; color: #ffffff !important; font-weight: bold !important; transition: transform 0.15s ease; transform: scale(1.08);`;
                } else {
                    btnLike.innerHTML = `👍 ${post.likes || 0}`;
                    btnLike.style.cssText = `transition: transform 0.15s ease; transform: scale(1);`;
                }
                setTimeout(() => { btnLike.style.transform = 'scale(1)'; }, 150);
            }

            if (panel) panel.classList.remove('activo');
        }
    }
};

// RENDERIZADO DEL PANEL DE NOTIFICACIONES
window.renderizarPanelNotificaciones = function() {
    const contenedorNotifs = document.getElementById('lista-notificaciones') || document.getElementById('contenedor-notificaciones');
    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];

    if (typeof window.actualizarBadgeCampana === 'function') {
        window.actualizarBadgeCampana();
    }

    if (!contenedorNotifs) return;

    if (notificaciones.length === 0) {
        contenedorNotifs.innerHTML = `<div style="padding: 20px; text-align: center; opacity: 0.6; font-size: 13px; color: #fff;">No tienes notificaciones por el momento.</div>`;
        return;
    }

    let html = '';
    notificaciones.forEach(notif => {
        const fondo = notif.leida ? 'transparent' : 'rgba(0, 102, 204, 0.08)';
        const puntoLeida = notif.leida ? '' : '<div style="width: 8px; height: 8px; background: #0066cc; border-radius: 50%; margin-left: auto;"></div>';
        
        html += `
            <div onclick="marcarNotificacionLeida(${notif.id})" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid rgba(255,255,255,0.06); background: ${fondo}; cursor: pointer; transition: background 0.2s;">
                <img src="${notif.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '')}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;">
                <div style="flex: 1; padding-right: 10px;">
                    <p style="margin: 0; font-size: 13.5px; color: #fff; line-height: 1.4; word-break: break-word;">
                        <strong>${notif.usuario || 'Usuario'}</strong> ${notif.mensaje}
                    </p>
                    <span style="font-size: 11px; opacity: 0.5; color: #ccc;">${notif.fecha || 'Reciente'}</span>
                </div>
                ${puntoLeida}
            </div>
        `;
    });

    contenedorNotifs.innerHTML = html;
};

window.marcarNotificacionLeida = function(notifId) {
    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    const idx = notificaciones.findIndex(n => n.id === notifId);
    if (idx !== -1) {
        notificaciones[idx].leida = true;
        localStorage.setItem('foca_notificaciones', JSON.stringify(notificaciones));
        window.renderizarPanelNotificaciones();
    }
};


// ==========================================
// MÓDULO DE INTERFAZ REFACTORIZADO (Plantillas)
// ==========================================

// 1. Renderizar Carrusel de Historias (Templates)
function renderizarCarruselHistorias(historias) {
    const contenedor = document.getElementById('lista-historias-amigos');
    const template = document.getElementById('template-historia-carrusel');
    if (!contenedor || !template || !Array.isArray(historias)) return;

    contenedor.innerHTML = '';

    historias.forEach((historia, index) => {
        const clon = template.content.cloneNode(true);
        const historiaItem = clon.querySelector('.historia-item-carrusel');
        
        if (historiaItem && historia.vistas) {
            historiaItem.classList.add('vista');
        }

        const avatar = clon.querySelector('.historia-avatar');
        if (avatar) avatar.src = historia.foto || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '');

        const nombre = clon.querySelector('.historia-nombre-autor');
        if (nombre) nombre.textContent = (historia.autor || 'Usuario').split(' ')[0];

        if (historiaItem) {
            historiaItem.addEventListener('click', () => {
                if (typeof verHistoria === 'function') verHistoria(index);
            });
        }

        contenedor.appendChild(clon);
    });
}

// 2. Renderizar Publicaciones del Muro (Templates)
function renderizarPublicacionesMuro(publicaciones) {
    const contenedor = document.getElementById('muro-publicaciones-noticias');
    const template = document.getElementById('template-publicacion-muro');
    if (!contenedor || !template || !Array.isArray(publicaciones)) return;

    contenedor.innerHTML = '';

    publicaciones.forEach(post => {
        const clon = template.content.cloneNode(true);

        const tarjeta = clon.querySelector('.tarjeta-post-muro');
        if (tarjeta) tarjeta.dataset.postId = post.id;

        const avatar = clon.querySelector('.post-autor-avatar');
        if (avatar) avatar.src = post.fotoUsuario || (typeof FOTO_PERFIL_DEFECTO !== 'undefined' ? FOTO_PERFIL_DEFECTO : '');

        const nombre = clon.querySelector('.post-autor-nombre');
        if (nombre) nombre.textContent = post.nombreUsuario || 'Usuario FOCA';

        const fecha = clon.querySelector('.post-fecha');
        if (fecha) fecha.textContent = post.fecha || 'Reciente';

        const subtitulo = clon.querySelector('.post-subtitulo');
        if (subtitulo) {
            if (post.subtitulo) {
                subtitulo.textContent = post.subtitulo;
            } else {
                subtitulo.remove();
            }
        }

        const txtPrincipal = clon.querySelector('.post-texto-principal');
        if (txtPrincipal) {
            if (post.texto) {
                txtPrincipal.textContent = post.texto;
            } else {
                txtPrincipal.remove();
            }
        }

        const mediaContenedor = clon.querySelector('.post-media-contenedor');
        if (mediaContenedor) {
            if (post.media) {
                mediaContenedor.innerHTML = `<img src="${post.media}" alt="Post Media" style="width: 100%; border-radius: 12px; margin-top: 10px;">`;
            } else {
                mediaContenedor.remove();
            }
        }

        const likeCounter = clon.querySelector('.like-contador');
        if (likeCounter) likeCounter.textContent = post.likes || 0;

        const commentCounter = clon.querySelector('.comentario-contador');
        if (commentCounter) commentCounter.textContent = post.comentarios?.length || 0;

        // --- Asignación de Eventos ---
        const btnLike = clon.querySelector('.btn-like-principal');
        if (btnLike) {
            btnLike.addEventListener('click', (e) => {
                if (typeof window.accMeGusta === 'function') window.accMeGusta(post.id, e);
            });
        }

        clon.querySelectorAll('.emoji-reaccion').forEach(emoji => {
            emoji.addEventListener('click', (e) => {
                const reaccion = e.target.dataset.reaccion;
                if (typeof window.seleccionarReaccion === 'function') {
                    window.seleccionarReaccion(post.id, reaccion, e);
                }
            });
        });

        const btnComentar = clon.querySelector('.btn-comentar');
        if (btnComentar) {
            btnComentar.addEventListener('click', () => {
                if (typeof window.accComentar === 'function') window.accComentar(post.id);
            });
        }

        const btnCompartir = clon.querySelector('.btn-compartir');
        if (btnCompartir) {
            btnCompartir.addEventListener('click', () => {
                if (typeof window.accCompartir === 'function') window.accCompartir(post.id);
            });
        }

        contenedor.appendChild(clon);
    });
}

// ==========================================
// MÓDULO DE NOTIFICACIONES (RECEPCIÓN Y CONTADORES)
// ==========================================

window.crearNotificacion = function(notif) {
    if (!notif) return;

    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];

    const nuevaNotificacion = {
        id: Date.now(),
        tipo: notif.tipo || 'info',
        postId: notif.postId || null,
        usuarioOrigen: notif.usuarioOrigen || 'Un usuario',
        usuarioDestinoId: notif.usuarioDestinoId || null,
        mensaje: notif.mensaje || 'interactuó con tu contenido',
        leida: false,
        fecha: notif.fecha || new Date().toISOString()
    };

    notificaciones.unshift(nuevaNotificacion);
    localStorage.setItem('foca_notificaciones', JSON.stringify(notificaciones));

    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }
    if (typeof window.renderizarPanelNotificaciones === 'function') {
        window.renderizarPanelNotificaciones();
    }
};

window.actualizarBadgeNotificaciones = function() {
    const badge = document.getElementById('badge-notificaciones') || document.getElementById('contador-notificaciones');
    if (!badge) return;

    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    const sinLeer = notificaciones.filter(n => !n.leida).length;

    if (sinLeer > 0) {
        badge.textContent = sinLeer > 99 ? '99+' : sinLeer;
        badge.style.display = 'inline-flex';
    } else {
        badge.style.display = 'none';
    }
};

window.renderizarPanelNotificaciones = function() {
    const contenedor = document.getElementById('panel-notificaciones-foca') || 
                       document.getElementById('contenedor-lista-notificaciones') || 
                       document.getElementById('lista-notificaciones');
    
    if (!contenedor) return;

    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];

    window.actualizarBadgeNotificaciones();

    if (notificaciones.length === 0) {
        contenedor.innerHTML = `
            <div style="padding: 18px; text-align: center; opacity: 0.7; font-size: 13px; color: #fff;">
                🦭 No tienes notificaciones por el momento.
            </div>`;
        return;
    }

    let html = `
        <div style="font-weight: bold; font-size: 13px; padding: 8px 12px; border-bottom: 1px solid rgba(255,255,255,0.1); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; color: #fff;">
            <span>🔔 Notificaciones</span>
            <small style="opacity: 0.6; cursor: pointer; color: #66b2ff;" onclick="limpiarTodasNotificaciones()">Limpiar</small>
        </div>`;

    notificaciones.forEach(n => {
        const fondo = n.leida ? 'transparent' : 'rgba(0, 102, 204, 0.18)';
        const textoNotif = n.texto || `<strong>${n.usuarioOrigen || 'Un usuario'}</strong> ${n.mensaje || 'interactuó con tu publicación'}`;
        const idPost = n.postId || n.idPost || null;
        const fechaFormateada = n.fecha ? new Date(n.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Reciente';

        html += `
            <div onclick="marcarYAbrirNotificacion(${n.id}, ${idPost})" 
                 style="display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 10px; background: ${fondo}; margin-bottom: 4px; cursor: pointer; transition: background 0.2s;"
                 onmouseover="this.style.background='rgba(255,255,255,0.1)'"
                 onmouseout="this.style.background='${fondo}'">
                
                <div style="flex: 1; text-align: left;">
                    <p style="margin: 0; font-size: 12.5px; line-height: 1.35; color: #ffffff;">${textoNotif}</p>
                    <span style="font-size: 10px; opacity: 0.5; color: #ccc;">${fechaFormateada}</span>
                </div>
                ${!n.leida ? '<span style="width: 7px; height: 7px; background: #ff3b30; border-radius: 50%; display: inline-block;"></span>' : ''}
            </div>
        `;
    });

    contenedor.innerHTML = html;
};

window.marcarYAbrirNotificacion = function(notifId, postId) {
    let notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];
    const idx = notificaciones.findIndex(n => n.id === notifId);

    if (idx !== -1) {
        notificaciones[idx].leida = true;
        localStorage.setItem('foca_notificaciones', JSON.stringify(notificaciones));
        window.actualizarBadgeNotificaciones();
        window.renderizarPanelNotificaciones();
    }

    const panel = document.getElementById('panel-notificaciones-foca') || document.getElementById('panel-notificaciones');
    if (panel) panel.style.display = 'none';

    if (postId && postId !== 'null') {
        const tarjetaPost = document.querySelector(`[data-post-id="${postId}"]`) || 
                            document.querySelector(`button[onclick*="${postId}"]`)?.closest('.tarjeta-creador, .tarjeta-post-muro');
        
        if (tarjetaPost) {
            tarjetaPost.scrollIntoView({ behavior: 'smooth', block: 'center' });
            tarjetaPost.style.transition = 'outline 0.3s ease, background-color 0.4s ease';
            tarjetaPost.style.outline = '2px solid #0066cc';
            tarjetaPost.style.backgroundColor = 'rgba(0, 102, 204, 0.2)';

            setTimeout(() => { 
                tarjetaPost.style.outline = 'none';
                tarjetaPost.style.backgroundColor = 'transparent';
            }, 2500);
        } else {
            alert("La publicación ya no se encuentra visible en el muro actual.");
        }
    }
};

window.limpiarTodasNotificaciones = function() {
    localStorage.setItem('foca_notificaciones', JSON.stringify([]));
    window.actualizarBadgeNotificaciones();
    window.renderizarPanelNotificaciones();
};

// ==========================================
// CONTROL ÚNICO DEL PANEL DE NOTIFICACIONES
// ==========================================

// 1. Abrir y cerrar el panel de notificaciones
window.togglePanelNotificaciones = function(evento) {
    if (evento) {
        evento.preventDefault();
        evento.stopPropagation();
    }

    const panel = document.getElementById('panel-notificaciones-foca');
    if (!panel) return;

    const estaAbierto = panel.style.display === 'block';

    if (estaAbierto) {
        panel.style.display = 'none';
    } else {
        panel.style.display = 'block';
        if (typeof window.renderizarPanelNotificaciones === 'function') {
            window.renderizarPanelNotificaciones();
        }
    }
};

// 2. Renderizar las notificaciones dentro del panel del HTML
window.renderizarPanelNotificaciones = function() {
    const contenedor = document.getElementById('panel-notificaciones-foca') || 
                       document.getElementById('contenedor-lista-notificaciones');

    if (!contenedor) return;

    const notificaciones = JSON.parse(localStorage.getItem('foca_notificaciones')) || [];

    if (typeof window.actualizarBadgeNotificaciones === 'function') {
        window.actualizarBadgeNotificaciones();
    }

    if (notificaciones.length === 0) {
        contenedor.innerHTML = `<div style="padding: 16px; text-align: center; opacity: 0.7; font-size: 13px;">🔔 No tienes notificaciones.</div>`;
        return;
    }

    let html = '';
    notificaciones.forEach(n => {
        const fondo = n.leida ? 'transparent' : 'rgba(0, 102, 204, 0.15)';
        const textoCompleto = n.texto || `<strong>${n.usuarioOrigen || 'Un usuario'}</strong> ${n.mensaje || 'interactuó contigo'}`;
        const idPostValido = n.postId || n.idPost || null;

        html += `
            <div onclick="marcarYAbrirNotificacion(${n.id}, ${idPostValido})" 
                 style="display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.08); background: ${fondo}; cursor: pointer; border-radius: 8px; margin-bottom: 4px;">
                <div style="flex: 1; text-align: left;">
                    <p style="margin: 0; font-size: 12.5px; line-height: 1.3; color: #ffffff;">${textoCompleto}</p>
                    <span style="font-size: 10px; opacity: 0.6;">${n.fecha ? n.fecha : 'Reciente'}</span>
                </div>
                ${!n.leida ? '<span style="width: 8px; height: 8px; background: #0066cc; border-radius: 50%; display: inline-block;"></span>' : ''}
            </div>
        `;
    });

    contenedor.innerHTML = html;
};

window.renderizarNotificaciones = window.renderizarPanelNotificaciones;

// 3. Cerrar el panel automáticamente si se hace clic fuera de él
document.addEventListener('click', function(e) {
    const btnFoca = document.getElementById('btn-notificaciones-foca');
    const panel = document.getElementById('panel-notificaciones-foca');
    
    if (btnFoca && panel && !btnFoca.contains(e.target) && !panel.contains(e.target)) {
        panel.style.display = 'none';
    }
});

// 4. Escuchar cambios en el localStorage
window.addEventListener('storage', (e) => {
    if (e.key === 'foca_notificaciones') {
        if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
        window.renderizarPanelNotificaciones();
    }
});

// 5. Inicializar al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    if (typeof window.actualizarBadgeNotificaciones === 'function') window.actualizarBadgeNotificaciones();
    window.renderizarPanelNotificaciones();
});

// ==========================================
// CONTROL DEL MODO OSCURO / CLARO (HTML EXACTO)
// ==========================================

window.toggleModoOscuro = function(evento) {
    if (evento) {
        evento.preventDefault();
        evento.stopPropagation();
    }

    const body = document.body;
    body.classList.toggle('modo-oscuro');

    const esOscuro = body.classList.contains('modo-oscuro');
    localStorage.setItem('foca_modo_oscuro', esOscuro ? 'true' : 'false');

    window.actualizarBotonApariencia(esOscuro);
};

window.actualizarBotonApariencia = function(esOscuro) {
    const btnTema = document.getElementById('btn-toggle-modo-oscuro');
    if (!btnTema) return;

    const spans = btnTema.querySelectorAll('span');
    if (spans.length >= 2) {
        // spans[0] es el icono de la izquierda (30px)
        // spans[1] es el texto central (1fr)
        if (esOscuro) {
            spans[0].textContent = '☀️';
            spans[1].textContent = 'Modo Claro';
        } else {
            spans[0].textContent = '🌙';
            spans[1].textContent = 'Modo Oscuro';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    // 1. Cargar el modo guardado
    const modoGuardado = localStorage.getItem('foca_modo_oscuro') === 'true';
    if (modoGuardado) {
        document.body.classList.add('modo-oscuro');
    }
    window.actualizarBotonApariencia(modoGuardado);

    // 2. Conectar el clic al botón manteniendo la maquetación
    const btnTema = document.getElementById('btn-toggle-modo-oscuro');
    if (btnTema) {
        btnTema.onclick = function(e) {
            window.toggleModoOscuro(e);
        };
    }
});

window.obtenerEtiquetaReaccionesMultiples = function(post) {
    const mapaLocal = typeof REACCIONES_MAP !== 'undefined' ? REACCIONES_MAP : {
        'love': { emoji: '❤️' }, 'fire': { emoji: '🔥' }, 
        'wow': { emoji: '😮' }, 'haha': { emoji: '😂' }, 'clap': { emoji: '👏' }
    };

    // Si la publicación no tiene detalle de reacciones múltiples aún, usa el formato simple
    if (!post.reaccionesDetalle || Object.keys(post.reaccionesDetalle).length === 0) {
        const reaccionActiva = (post.miVoto && mapaLocal[post.miVoto]) ? mapaLocal[post.miVoto] : null;
        const emoji = reaccionActiva ? reaccionActiva.emoji : '❤️';
        return `${emoji} ${post.likes || 0}`;
    }

    // Contar frecuencia de cada emoji
    const conteo = {};
    Object.values(post.reaccionesDetalle).forEach(clave => {
        conteo[clave] = (conteo[clave] || 0) + 1;
    });

    // Obtener los 3 emojis más votados
    const masUsados = Object.keys(conteo)
        .sort((a, b) => conteo[b] - conteo[a])
        .slice(0, 3)
        .map(clave => mapaLocal[clave] ? mapaLocal[clave].emoji : '❤️')
        .join('');

    const totalTotal = Object.keys(post.reaccionesDetalle).length;
    return `${masUsados} ${totalTotal}`;
};

// ==========================================
// AVISOS ELEGANTES (TOASTS) Y PERFIL
// ==========================================

window.mostrarToastFoca = function(mensaje, tipo = 'exito') {
    const contenedor = document.getElementById('contenedor-toast-foca');
    if (!contenedor) return;

    const toast = document.createElement('div');
    toast.className = 'toast-foca';
    
    // Cambiar el color del borde según el tipo de aviso
    if (tipo === 'eliminar') toast.style.borderLeftColor = '#ff3b30';
    if (tipo === 'info') toast.style.borderLeftColor = '#ffcc00';

    toast.innerHTML = `<span>${mensaje}</span>`;
    contenedor.appendChild(toast);

    // Animación de salida automática a los 3 segundos
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

// ==========================================
// CREADOR DE PUBLICACIONES (VISTA PERFIL)
// ==========================================
(function inicializarCreadorPerfil() {
    let archivosPerfilProcesados = [];

    // 1. ESCUCHAR CARGA DE ARCHIVOS (IMÁGENES / VIDEOS)
    document.addEventListener('change', (e) => {
        if (e.target && e.target.id === 'input-media-publicacion-perfil') {
            const archivos = Array.from(e.target.files);
            if (archivos.length === 0) return;

            if (archivos.length > 6) {
                alert('⚠️ Solo puedes subir un máximo de 6 fotos o videos a la vez.');
                e.target.value = '';
                return;
            }

            archivosPerfilProcesados = [];
            const mediaVistaPrevia = document.getElementById('media-vista-previa-perfil');
            const contenedorVistaPrevia = document.getElementById('vista-previa-contenedor-perfil');

            if (mediaVistaPrevia) mediaVistaPrevia.innerHTML = '';

            let leidos = 0;
            archivos.forEach(archivo => {
                const lector = new FileReader();
                lector.onload = function(evento) {
                    const base64 = evento.target.result;
                    const esImagen = archivo.type.startsWith('image/');
                    
                    archivosPerfilProcesados.push({
                        media: base64,
                        tipoMedia: esImagen ? 'imagen' : 'video'
                    });

                    leidos++;
                    if (leidos === archivos.length) {
                        if (mediaVistaPrevia) {
                            let html = `<div style="display: grid; grid-template-columns: repeat(${archivosPerfilProcesados.length > 1 ? 2 : 1}, 1fr); gap: 6px; margin-top: 10px;">`;
                            archivosPerfilProcesados.forEach(item => {
                                html += item.tipoMedia === 'imagen'
                                    ? `<img src="${item.media}" style="width: 100%; height: 120px; object-fit: cover; border-radius: 8px;">`
                                    : `<video src="${item.media}" controls style="width: 100%; height: 120px; object-fit: cover; border-radius: 8px;"></video>`;
                            });
                            html += `</div>`;
                            mediaVistaPrevia.innerHTML = html;
                        }
                        if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'block';
                    }
                };
                lector.readAsDataURL(archivo);
            });
        }
    });

    // 2. ESCUCHAR CLICS EN QUITAR MEDIA Y PUBLICAR
    document.addEventListener('click', (e) => {
        // Quitar fotos seleccionadas
        if (e.target && e.target.id === 'btn-quitar-media-perfil') {
            if (e) e.preventDefault();
            archivosPerfilProcesados = [];
            const inputMedia = document.getElementById('input-media-publicacion-perfil');
            const mediaVistaPrevia = document.getElementById('media-vista-previa-perfil');
            const contenedorVistaPrevia = document.getElementById('vista-previa-contenedor-perfil');

            if (inputMedia) inputMedia.value = '';
            if (mediaVistaPrevia) mediaVistaPrevia.innerHTML = '';
            if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'none';
        }

        // Publicar post
        if (e.target && e.target.id === 'btn-publicar-perfil') {
            if (e) e.preventDefault();

            const inputTexto = document.getElementById('input-publicacion-perfil');
            const inputMedia = document.getElementById('input-media-publicacion-perfil');
            const contenedorVistaPrevia = document.getElementById('vista-previa-contenedor-perfil');
            const texto = inputTexto ? inputTexto.value.trim() : '';

            if (!texto && archivosPerfilProcesados.length === 0) {
                alert('Escribe un mensaje o adjunta al menos una foto/video antes de publicar.');
                return;
            }

            const perfilGuardado = typeof window.obtenerPerfilActivo === 'function' ? window.obtenerPerfilActivo() : {};
            const idUnico = Date.now();
            const fechaHoraFinal = typeof obtenerFechaHoraActual === 'function' ? obtenerFechaHoraActual() : new Date().toLocaleString();

            // Guardar en el álbum personal
            if (typeof guardarEnAlbumFotos === 'function') {
                archivosPerfilProcesados.forEach((adjunto, index) => {
                    if (adjunto.tipoMedia === 'imagen') {
                        guardarEnAlbumFotos(idUnico + index, adjunto.media, texto || 'Foto de publicación', fechaHoraFinal);
                    }
                });
            }

            let posts = JSON.parse(localStorage.getItem('foca_publicaciones')) || [];
            const nuevoPost = {
                id: idUnico,
                nombreUsuario: perfilGuardado.nombre || 'Usuario FOCA',
                fotoUsuario: perfilGuardado.foto || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=300',
                texto: texto,
                archivos: archivosPerfilProcesados,
                media: archivosPerfilProcesados.length > 0 ? archivosPerfilProcesados[0].media : null,
                tipoMedia: archivosPerfilProcesados.length > 0 ? archivosPerfilProcesados[0].tipoMedia : null,
                fecha: fechaHoraFinal,
                likes: 0,
                dislikes: 0,
                miVoto: null,
                comentarios: []
            };

            posts.unshift(nuevoPost);
            localStorage.setItem('foca_publicaciones', JSON.stringify(posts));

            // Limpiar campos
            if (inputTexto) inputTexto.value = '';
            if (inputMedia) inputMedia.value = '';
            archivosPerfilProcesados = [];
            if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = 'none';

            // Actualizar muro y álbum
            if (typeof window.actualizarVistaEnVivo === 'function') window.actualizarVistaEnVivo();
            if (typeof renderizarAlbumPerfil === 'function') renderizarAlbumPerfil();
        }
    });
})();