
// La sesión se valida antes de cargar esta página.
let usuarioActual;

// ---- Catálogo: viene de la base de datos (API) ----
const ETIQUETAS = { '7750001': 'Popular', '7750005': 'Popular', '7750007': 'Nuevo' };
let productos = [];

function esc(text) {
    const el = document.createElement('span');
    el.textContent = text ?? '';
    return el.innerHTML;
}

async function cargarProductos() {
    const res = await fetch('/api/products');
    if (res.status === 401) { location.replace('index.html'); return; }
    if (!res.ok) throw new Error('No se pudo cargar el catálogo.');
    const data = await res.json();
    productos = data.products.map(p => ({
        id: p.id,
        nombre: esc(p.name),
        unidad: esc(p.unit),
        categoria: esc(p.category),
        precio: Number(p.price),
        stock: Number(p.stock),
        imagen: p.image ? esc(p.image) : '',
        etiqueta: p.stock <= 0 ? 'Agotado' : ETIQUETAS[p.code]
    }));
}

let carrito = {};               // { idProducto: cantidad }
let categoriaActiva = 'Todos';

const $ = id => document.getElementById(id);
const soles = n => 'S/ ' + n.toFixed(2);
const porId = id => productos.find(p => p.id === id);

// INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', async () => {
    usuarioActual = await currentUser();
    if (!usuarioActual) return;
    iniciarUsuario();
    iniciarSwiper();
    iniciarCategoriasPortada();
    iniciarFormularios();
    renderCarrito();
    try { await cargarProductos(); } catch (e) { mostrarMsg(e.message); }
    renderChips();
    renderProductos();
});

// USUARIO / MENÚ
function iniciarUsuario() {
    $('menuUsuario').textContent = usuarioActual.username;
    $('menuRol').textContent = 'Comprador';

    if (usuarioActual.foto) {
        $('avatarLetra').parentElement.style.backgroundImage = `url('${usuarioActual.foto}')`;
    } else {
        $('avatarLetra').textContent = usuarioActual.name[0].toUpperCase();
    }

    $('linkPerfil').addEventListener('click', e => {
        e.preventDefault();
        // TODO: window.location.href = 'perfil.html';
    });
    $('cerrarSesion').addEventListener('click', e => { e.preventDefault(); logout(); });
}

// CARRUSEL SWIPER
function iniciarSwiper() {
    if (typeof Swiper === 'undefined') return;

    new Swiper('.inspirationSwiper', {
        loop: true,
        spaceBetween: 20,
        slidesPerView: 1,
        autoplay: { delay: 3500, disableOnInteraction: false },
        pagination: { el: '.swiper-pagination', clickable: true },
        breakpoints: {
            768: { slidesPerView: 1 },
            992: { slidesPerView: 2 }
        }
    });
}

// CATEGORÍAS DE LA PORTADA -> filtran el catálogo
function iniciarCategoriasPortada() {
    document.querySelectorAll('.category-card').forEach(card => {
        card.addEventListener('click', () => {
            categoriaActiva = card.dataset.filter;
            renderChips();
            renderProductos();
        });
    });
}

// CATÁLOGO
function renderChips() {
    const cats = ['Todos', ...new Set(productos.map(p => p.categoria))];
    $('chips').innerHTML = '';

    cats.forEach(c => {
        const b = document.createElement('button');
        b.className = 'filter-btn' + (c === categoriaActiva ? ' active' : '');
        b.textContent = c;
        b.addEventListener('click', () => {
            categoriaActiva = c;
            renderChips();
            renderProductos();
        });
        $('chips').appendChild(b);
    });
}

function renderProductos() {
    const q = $('buscar').value.trim().toLowerCase();

    const lista = productos.filter(p =>
        (categoriaActiva === 'Todos' || p.categoria === categoriaActiva) &&
        (p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q))
    );

    $('grid').innerHTML = '';

    lista.forEach(p => {
        const col = document.createElement('div');
        col.className = 'col-6 col-md-4 col-lg-3';
        col.innerHTML = `
            <article class="product-card">
                <div class="product-image">
                    ${p.etiqueta ? `<span class="product-tag ${p.etiqueta === 'Nuevo' ? 'new-tag' : ''}">${p.etiqueta}</span>` : ''}
                    ${p.imagen
                ? `<img src="${p.imagen}" alt="${p.nombre}">`
                : '<div class="img-placeholder"><i class="bi bi-basket2"></i></div>'}
                </div>
                <div class="product-info">
                    <span class="product-category">${p.categoria.toUpperCase()}</span>
                    <h3>${p.nombre}</h3>
                    <span class="product-unit">${p.unidad}</span>
                    <div class="product-bottom">
                        <strong>${soles(p.precio)}</strong>
                        <button class="add-cart" aria-label="Agregar al pedido">
                            <i class="bi bi-bag-plus"></i>
                        </button>
                    </div>
                </div>
            </article>`;

     const btn = col.querySelector('.add-cart');

btn.addEventListener('click', () => {
    if (p.stock <= 0) {
        btn.classList.add('agotado');
        btn.textContent = 'Agotado';
        btn.setAttribute('aria-label', `${p.nombre} agotado`);
        mostrarMsg(`${p.nombre}: producto agotado.`);
        return;
    }

    const cantidadAnterior = carrito[p.id] || 0;
    agregar(p.id);

    if ((carrito[p.id] || 0) > cantidadAnterior) {
        btn.innerHTML = '<i class="bi bi-check-lg"></i>';
        setTimeout(() => {
            btn.innerHTML = '<i class="bi bi-bag-plus"></i>';
        }, 800);
    }
});

        $('grid').appendChild(col);
    });

    $('sinResultados').classList.toggle('d-none', lista.length > 0);
}

$('buscar').addEventListener('input', renderProductos);

// CARRITO
function agregar(id) {
    const p = porId(id);
    if (!p) return;
    if ((carrito[id] || 0) + 1 > p.stock) {
        return mostrarMsg(p.stock > 0 ? `Solo quedan ${p.stock} unidades disponibles.` : 'Producto agotado.');
    }
    carrito[id] = (carrito[id] || 0) + 1;
    mostrarMsg('');
    renderCarrito();
}

function cambiarCantidad(id, delta) {
    const nueva = (carrito[id] || 0) + delta;
    if (nueva <= 0) delete carrito[id];
    else if (nueva > porId(id).stock) return mostrarMsg(`Solo quedan ${porId(id).stock} unidades disponibles.`);
    else carrito[id] = nueva;
    renderCarrito();
}

function quitar(id) {
    delete carrito[id];
    renderCarrito();
}

function abrirCarrito() {
    $('carrito').classList.add('open');
    $('overlay').classList.add('show');
}

function cerrarCarrito() {
    $('carrito').classList.remove('open');
    $('overlay').classList.remove('show');
}

function totalPedido() {
    return Object.entries(carrito).reduce((s, [id, c]) => s + porId(+id).precio * c, 0);
}

function renderCarrito() {
    const ids = Object.keys(carrito);
    const cont = $('items');
    $('carrito').classList.toggle('vacio', ids.length === 0);

    if (ids.length === 0) {
        cont.innerHTML = `
            <div class="cart-empty">
                <i class="bi bi-cart3"></i>
                <p>Tu carrito está vacío</p>
                <small>Agrega productos para armar tu pedido</small>
            </div>`;
    } else {

        cont.innerHTML = '';
        ids.forEach(id => {
            const p = porId(+id);
            const fila = document.createElement('div');
            fila.className = 'cart-item';
            fila.innerHTML = `
                <div class="cart-item-info">
                    ${p.nombre}
                    <small>${p.unidad} · ${soles(p.precio)} c/u</small>
                </div>
                <div class="quantity-controls">
                    <button type="button" data-d="-1" aria-label="Reducir">−</button>
                    <span>${carrito[id]}</span>
                    <button type="button" data-d="1" aria-label="Aumentar">+</button>
                </div>
                <strong class="item-subtotal">${soles(p.precio * carrito[id])}</strong>
                <button type="button" class="remove-item" aria-label="Quitar">
                    <i class="bi bi-trash"></i>
                </button>`;

            fila.querySelectorAll('.quantity-controls button').forEach(b =>
                b.addEventListener('click', () => cambiarCantidad(+id, +b.dataset.d)));
            fila.querySelector('.remove-item').addEventListener('click', () => quitar(+id));

            cont.appendChild(fila);
        });
    }

    const cantidad = Object.values(carrito).reduce((s, c) => s + c, 0);
    $('contador').textContent = cantidad;
    $('contadorNav').textContent = cantidad;
    $('total').textContent = soles(totalPedido());
}

// FORMULARIOS
function mostrarMsg(texto, tipo = 'error') {
    const colores = { ok: '#267447', error: '#b42318' };
    $('msg').textContent = texto;
    $('msg').style.color = colores[tipo];
}

function iniciarFormularios() {
    $('btnAbrirCarrito').addEventListener('click', abrirCarrito);
    $('btnCerrarCarrito').addEventListener('click', cerrarCarrito);
    $('overlay').addEventListener('click', cerrarCarrito);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarCarrito(); });
    // Mostrar dirección solo para delivery
    $('entrega').addEventListener('change', () => {
        $('boxDireccion').classList.toggle('d-none', $('entrega').value !== 'Delivery');
    });

    // Vaciar pedido
    $('btnVaciar').addEventListener('click', () => {
        carrito = {};
        mostrarMsg('');
        renderCarrito();
    });

    // Confirmar pedido
    // Pestañas del panel: carrito / mis pedidos
    $('tabCarrito').addEventListener('click', () => mostrarVista('carrito'));
    $('tabPedidos').addEventListener('click', () => {
        $('msgPedido').textContent = '';
        mostrarVista('pedidos');
        cargarMisPedidos();
    });

    // Confirmar pedido
    $('formPedido').addEventListener('submit', async e => {
        e.preventDefault();

        if (Object.keys(carrito).length === 0) return mostrarMsg('Agrega al menos un producto.');
        if (!$('entrega').value) return mostrarMsg('Selecciona el tipo de entrega.');
        if ($('entrega').value === 'Delivery' && !$('direccion').value.trim())
            return mostrarMsg('Ingresa la dirección de entrega.');

        const pedido = {
            delivery: $('entrega').value,
            address: $('entrega').value === 'Delivery' ? $('direccion').value.trim() : '',
            payment: $('pago').value,
            items: Object.entries(carrito).map(([id, c]) => ({ productId: +id, quantity: c }))
        };

        const boton = e.target.querySelector('button[type="submit"]');
        boton.disabled = true;
        try {
            const creado = await guardarPedido(pedido);
            carrito = {};
            $('formPedido').reset();
            $('boxDireccion').classList.add('d-none');
            mostrarMsg('');
            renderCarrito();
            mostrarVista('pedidos');
            $('msgPedido').style.color = '#267447';
            $('msgPedido').textContent = `¡Pedido ${creado.code} enviado! Total ${soles(creado.total)}. Lo recibirá el vendedor.`;
            await cargarMisPedidos(creado.id);
        } catch (error) {
            mostrarMsg(error.message);
        } finally {
            boton.disabled = false;
        }
    });

    // Suscripción (demostrativa)
    $('formNewsletter').addEventListener('submit', e => {
        e.preventDefault();
        $('mensajeNewsletter').style.color = '#267447';
        $('mensajeNewsletter').textContent = '¡Gracias por suscribirte a Minimarket Melba!';
        e.target.reset();
    });
}

async function guardarPedido(pedido) {
    const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido)
    });
    if (res.status === 401) {
        location.replace('index.html');
        throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'No se pudo enviar el pedido.');
    return data.order;
}

// MIS PEDIDOS (tickets)
const ESTADOS = { pendiente: 'Pendiente', armado: 'Armado', completado: 'Completado', cancelado: 'Cancelado' };

function mostrarVista(vista) {
    const enPedidos = vista === 'pedidos';
    $('vistaCarrito').classList.toggle('d-none', enPedidos);
    $('vistaPedidos').classList.toggle('d-none', !enPedidos);
    $('tabCarrito').classList.toggle('active', !enPedidos);
    $('tabPedidos').classList.toggle('active', enPedidos);
}

async function cargarMisPedidos(idAbierto = null) {
    try {
        const res = await fetch('/api/orders');
        if (res.status === 401) { location.replace('index.html'); return; }
        if (!res.ok) throw new Error('No se pudieron cargar tus pedidos.');
        const data = await res.json();
        renderMisPedidos(data.orders, idAbierto);
    } catch (error) {
        $('listaPedidos').innerHTML = `<p class="empty-message">${esc(error.message)}</p>`;
    }
}

function renderMisPedidos(orders, idAbierto) {
    const cont = $('listaPedidos');
    if (orders.length === 0) {
        cont.innerHTML = '<p class="empty-message">Aún no has hecho pedidos.</p>';
        return;
    }
    cont.innerHTML = '';
    orders.forEach(o => {
        const fecha = new Date(o.createdAt).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
        const ticket = document.createElement('article');
        ticket.className = 'ticket' + (o.id === idAbierto ? ' abierto' : '');
        ticket.innerHTML = `
            <button type="button" class="ticket-cab">
                <span><b>${esc(o.code)}</b><small>${esc(fecha)}</small></span>
                <span class="ticket-estado estado-${esc(o.status)}">${esc(ESTADOS[o.status] || o.status)}</span>
                <strong>${soles(Number(o.total))}</strong>
            </button>
            <div class="ticket-detalle">
                <ul>${o.items.map(i => `
                    <li><span>${Number(i.quantity)} × ${esc(i.name)} <small>(${esc(i.unit)})</small></span>
                        <span>${soles(Number(i.price) * Number(i.quantity))}</span></li>`).join('')}
                </ul>
                <p><b>Entrega:</b> ${esc(o.delivery)}${o.address ? ' · ' + esc(o.address) : ''}</p>
                <p><b>Pago:</b> ${esc(o.payment)}</p>
                                <p class="ticket-total"><b>Total</b><b>${soles(Number(o.total))}</b></p>
                ${o.status === 'pendiente' ? '<button type="button" class="btn-cancelar-pedido">Cancelar pedido</button>' : ''}
            </div>`;
        ticket.querySelector('.ticket-cab').addEventListener('click', () => ticket.classList.toggle('abierto'));
        const btnCancelar = ticket.querySelector('.btn-cancelar-pedido');
        if (btnCancelar) btnCancelar.addEventListener('click', () => cancelarPedido(o));
        cont.appendChild(ticket);
    });
}

async function cancelarPedido(o) {
    if (!confirm(`¿Cancelar el pedido ${o.code}?`)) return;
    const msg = $('msgPedido');
    try {
        const res = await fetch(`/api/orders/${o.id}/cancel`, { method: 'PATCH' });
        if (res.status === 401) { location.replace('index.html'); return; }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo cancelar el pedido.');
        msg.style.color = '#267447';
        msg.textContent = `Pedido ${o.code} cancelado.`;
    } catch (error) {
        msg.style.color = '#c0392b';
        msg.textContent = error.message;
    }
    await cargarMisPedidos(o.id);
}
