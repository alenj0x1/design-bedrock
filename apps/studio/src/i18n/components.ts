import type { Category, ComponentNode, ComponentSpec, DocumentNode } from "@design-bedrock/specs";

// The components in words, for the preview's gallery and the composer. Kept apart from the
// Studio's messages so the preview frame loads only these. A component, example, state or value
// that the dictionaries do not know keeps the spec's own English words.

export type WordsLang = "en" | "es";

export interface ComponentWords {
  categories: Record<Category, string>;
  /** Spec states by name, as the preview's state columns, and `default` for none. */
  states: Record<string, string>;
  /** Values of the options that make a matrix's rows (variant, tone). */
  values: Record<string, string>;
  /** Each spec by name: its title and its examples' titles by id. */
  components: Record<string, { title: string; examples: Record<string, string> }>;
  /** Text inside the examples, by its English words. English needs none. */
  text: Record<string, string>;
  /** Option names, for the composer's controls. English writes out the name itself. */
  options: Record<string, string>;
}

const en: ComponentWords = {
  categories: {
    actions: "Actions",
    forms: "Forms",
    overlays: "Overlays",
    navigation: "Navigation",
    structure: "Structure",
    display: "Display",
  },
  states: {
    default: "Default",
    hover: "Hover",
    active: "Pressed",
    "focus-visible": "Focus",
    disabled: "Disabled",
    loading: "Loading",
    pressed: "Toggled on",
    readonly: "Read-only",
    invalid: "Invalid",
    revealed: "Shown",
    "over-limit": "Over the limit",
    checked: "Checked",
    indeterminate: "Indeterminate",
    "image-failed": "Photo failed",
    current: "Current",
    open: "Open",
    modal: "Modal",
    action: "Action",
    flip: "Mirrored in RTL",
    focus: "Focus",
    hidden: "Hidden",
    selected: "Selected",
    "overflow-start": "Overflow at start",
    "overflow-end": "Overflow at end",
  },
  values: {
    default: "Default",
    solid: "Solid",
    soft: "Soft",
    outline: "Outline",
    ghost: "Ghost",
    neutral: "Neutral",
    accent: "Accent",
    danger: "Danger",
    info: "Information",
    success: "Success",
    warning: "Warning",
    secondary: "Secondary",
    muted: "Muted",
  },
  // English titles come from the specs themselves.
  components: {},
  text: {},
  options: {},
};

const es: ComponentWords = {
  categories: {
    actions: "Acciones",
    forms: "Formularios",
    overlays: "Capas",
    navigation: "Navegación",
    structure: "Estructura",
    display: "Presentación",
  },
  states: {
    default: "Normal",
    hover: "Al pasar",
    active: "Presionado",
    "focus-visible": "Foco",
    disabled: "Deshabilitado",
    loading: "Cargando",
    pressed: "Activado",
    readonly: "Solo lectura",
    invalid: "Inválido",
    revealed: "Visible",
    "over-limit": "Sobre el límite",
    checked: "Marcado",
    indeterminate: "Indeterminado",
    "image-failed": "Foto no cargada",
    current: "Actual",
    open: "Abierto",
    modal: "Modal",
    action: "Acción",
    flip: "Invertido en RTL",
    focus: "Foco",
    hidden: "Oculto",
    selected: "Seleccionado",
    "overflow-start": "Desborde al inicio",
    "overflow-end": "Desborde al final",
  },
  values: {
    default: "Normal",
    solid: "Sólido",
    soft: "Suave",
    outline: "Contorno",
    ghost: "Fantasma",
    neutral: "Neutro",
    accent: "Acento",
    danger: "Peligro",
    info: "Información",
    success: "Éxito",
    warning: "Advertencia",
    secondary: "Secundario",
    muted: "Atenuado",
  },
  components: {
    alert: {
      title: "Alerta",
      examples: {
        info: "Información",
        success: "Éxito, anunciado con calma",
        warning: "Advertencia",
        danger: "Error, anunciado de inmediato",
        dismissible: "Se puede cerrar",
        "no-icon": "Sin ícono",
        "with-action": "Con una acción",
      },
    },
    avatar: {
      title: "Avatar",
      examples: {
        initials: "Iniciales",
        accented: "Nombre con tilde",
        image: "Foto",
        square: "Equipo",
        small: "Pequeño",
        large: "Grande",
        decorative: "Decorativo, junto al nombre",
      },
    },
    badge: {
      title: "Insignia",
      examples: {
        default: "Neutra",
        success: "Éxito",
        warning: "Advertencia",
        "danger-solid": "Peligro sólida",
        "accent-outline": "Acento con contorno",
        "with-icon": "Con un ícono",
        count: "Un conteo",
      },
    },
    checkbox: {
      title: "Casilla",
      examples: {
        default: "Normal",
        checked: "Marcada",
        description: "Con una descripción",
        indeterminate: "Algunos elementos marcados",
        error: "Con un error",
        disabled: "Deshabilitada",
        small: "Pequeña",
      },
    },
    kbd: {
      title: "Tecla",
      examples: { key: "Una tecla", shortcut: "Un atajo", symbol: "Un símbolo con su nombre" },
    },
    option: {
      title: "Opción",
      examples: {
        default: "Normal",
        placeholder: "Marcador de posición",
        disabled: "No disponible",
        "label-as-value": "Etiqueta enviada como valor",
      },
    },
    progress: {
      title: "Progreso",
      examples: {
        default: "Subiendo",
        "value-text": "Valor en palabras",
        indeterminate: "Indeterminado",
        success: "Listo",
        danger: "Sobre un límite",
        "no-value-text": "Sin texto del valor",
      },
    },
    radio: {
      title: "Opción de radio",
      examples: {
        default: "Normal",
        description: "Con una descripción",
        disabled: "Deshabilitada",
        "no-text": "Nombrada con aria-label",
      },
    },
    "radio-group": {
      title: "Grupo de opciones",
      examples: {
        default: "Normal",
        horizontal: "En una fila",
        descriptions: "Con descripciones",
        error: "Con un error",
        disabled: "Deshabilitado",
        small: "Pequeño, con una opción no disponible",
      },
    },
    select: {
      title: "Lista desplegable",
      examples: {
        default: "Normal",
        description: "Con una descripción",
        error: "Obligatoria, con un error",
        disabled: "Deshabilitada",
        small: "Pequeña",
        "full-width": "A todo el ancho",
      },
    },
    skeleton: {
      title: "Esqueleto",
      examples: {
        line: "Una línea",
        paragraph: "Un párrafo",
        circle: "Un avatar",
        "circle-large": "Un avatar grande",
        block: "Una foto",
      },
    },
    spinner: {
      title: "Indicador de carga",
      examples: {
        default: "Cargando",
        labelled: "Dice qué carga",
        small: "Pequeño",
        large: "Grande",
      },
    },
    switch: {
      title: "Interruptor",
      examples: {
        default: "Apagado",
        on: "Encendido",
        description: "Con una descripción",
        disabled: "Deshabilitado",
        small: "Pequeño",
        large: "Grande",
      },
    },
    button: {
      title: "Botón",
      examples: {
        main: "Acción principal",
        default: "Otra acción",
        soft: "Acción secundaria",
        ghost: "Acción de barra",
        danger: "Acción destructiva",
        "icon-only": "Solo ícono",
        "with-icon": "Ícono y texto",
        loading: "Cargando",
        disabled: "Deshabilitado",
        "disabled-focusable": "Deshabilitado, aún enfocable",
        toggle: "Alternar",
        link: "Enlace con aspecto de botón",
        small: "Pequeño",
      },
    },
    field: {
      title: "Campo",
      examples: {
        default: "Campo obligatorio",
        description: "Con una descripción",
        required: "Marcado como obligatorio",
        optional: "Opcional",
        invalid: "Con un error",
        disabled: "Deshabilitado",
        "read-only": "Solo lectura",
        password: "Contraseña que se puede mostrar",
        search: "Búsqueda con Borrar",
        "prefix-suffix": "Prefijo y sufijo",
        counter: "Cerca de su límite",
        multiline: "Varias líneas",
      },
    },
    icon: {
      title: "Ícono",
      examples: { decorative: "Decorativo", labelled: "Con su propia etiqueta" },
    },
    breadcrumbs: {
      title: "Ruta de navegación",
      examples: {
        default: "Página actual como texto",
        "current-link": "Página actual como enlace",
        translated: "Etiqueta traducida",
        long: "Nombres largos ajustan línea",
      },
    },
    card: {
      title: "Tarjeta",
      examples: {
        default: "Solo contenido",
        title: "Con título",
        actions: "Con acciones",
        article: "Un artículo en un listado",
      },
    },
    dialog: {
      title: "Diálogo",
      examples: {
        form: "Formulario corto",
        confirm: "Confirmación destructiva",
        wide: "Ancho, con una acción",
        "light-dismiss": "Se cierra al hacer clic afuera",
        "non-modal": "No modal",
      },
    },
    "dialog-footer": {
      title: "Pie de diálogo",
      examples: { actions: "Acciones" },
    },
    divider: {
      title: "Divisor",
      examples: {
        horizontal: "Horizontal",
        vertical: "Vertical, en una fila",
      },
    },
    grid: {
      title: "Cuadrícula",
      examples: {
        auto: "Tantas columnas como quepan",
        columns: "Hasta tres columnas",
        "small-tiles": "Celdas pequeñas",
        "two-columns": "Dos columnas, alineadas arriba",
      },
    },
    heading: {
      title: "Encabezado",
      examples: {
        page: "Título de página",
        section: "Sección",
        small: "Pequeño, manteniendo su nivel",
        display: "Tamaño destacado",
        icon: "Con un ícono",
      },
    },
    link: {
      title: "Enlace",
      examples: {
        default: "Enlace",
        hover: "Subrayado al pasar",
        external: "Abre en una pestaña nueva",
        "external-translated": "Externo, nota traducida",
        icon: "Con un ícono",
      },
    },
    menu: {
      title: "Menú",
      examples: {
        actions: "Acciones",
        more: "Más acciones",
        checkable: "Opciones que quedan marcadas",
        small: "Pequeño",
      },
    },
    "menu-item": {
      title: "Elemento de menú",
      examples: {
        default: "Acción",
        checkbox: "Encendido o apagado",
        danger: "Destructivo",
      },
    },
    "menu-separator": {
      title: "Separador de menú",
      examples: { default: "Separador" },
    },
    popover: {
      title: "Panel flotante",
      examples: {
        details: "Detalles",
        "with-actions": "Con acciones",
        "icon-only": "Disparador con ícono",
        above: "Encima del disparador",
      },
    },
    stack: {
      title: "Pila",
      examples: {
        column: "Columna",
        row: "Fila de acciones",
        between: "Repartido a los extremos",
        nested: "Pilas anidadas",
        form: "Formulario de búsqueda",
        nav: "Enlaces de navegación",
      },
    },
    "tab-panel": {
      title: "Panel de pestaña",
      examples: {
        text: "Contenido de texto",
        components: "Componentes adentro",
        disabled: "Deshabilitado",
      },
    },
    tabs: {
      title: "Pestañas",
      examples: {
        default: "Secciones de ajustes",
        selected: "Otro panel seleccionado",
        disabled: "Una pestaña deshabilitada",
        manual: "Activación manual",
        vertical: "Vertical",
        small: "Pequeño",
      },
    },
    text: {
      title: "Texto",
      examples: {
        paragraph: "Párrafo",
        secondary: "Descripción",
        muted: "Pista",
        danger: "Error",
        success: "Resultado",
        "with-link": "Con un enlace",
        strong: "Énfasis fuerte",
      },
    },
    tooltip: {
      title: "Descripción emergente",
      examples: {
        "icon-button": "En un botón de ícono",
        below: "Debajo",
        "disabled-reason": "Por qué un control está deshabilitado",
      },
    },
  },
  text: {
    "Save changes": "Guardar cambios",
    Cancel: "Cancelar",
    Invite: "Invitar",
    Duplicate: "Duplicar",
    "Delete project": "Eliminar proyecto",
    Close: "Cerrar",
    "New project": "Nuevo proyecto",
    Publish: "Publicar",
    Bold: "Negrita",
    Edit: "Editar",
    Warning: "Advertencia",
    Loading: "Cargando",
    "Full name": "Nombre completo",
    Username: "Nombre de usuario",
    "Letters, digits and dashes. You can change it later.":
      "Letras, números y guiones. Puedes cambiarlo después.",
    "Work email": "Correo del trabajo",
    Company: "Empresa",
    Email: "Correo",
    "Enter an email address like name@example.com": "Escribe un correo como nombre@ejemplo.com",
    Plan: "Plan",
    "Account ID": "ID de la cuenta",
    Password: "Contraseña",
    "Search projects": "Buscar proyectos",
    Price: "Precio",
    "Display name": "Nombre visible",
    Message: "Mensaje",
    "Tell us what happened and what you expected.": "Cuéntanos qué pasó y qué esperabas.",
    "(optional)": "(opcional)",
    "(required)": "(obligatorio)",
    "Characters left: {count}": "Caracteres restantes: {count}",
    "Characters over the limit: {count}": "Caracteres de más: {count}",
    Clear: "Borrar",
    "Show password": "Mostrar contraseña",
    "Sign in": "Iniciar sesión",
    "Remember me": "Recordarme",
    "Ana Torres": "Ana Torres",
    "We send receipts and security alerts here.":
      "Aquí enviamos los recibos y las alertas de seguridad.",
    "Weekly summary": "Resumen semanal",
    "Product news": "Novedades del producto",
    Dashboard: "Panel",
    "Builds this month": "Compilaciones del mes",
    "12.4 GB": "12,4 GB",
    Healthy: "En buen estado",
    "+12%": "+12 %",
    "9 of 10": "9 de 10",
    "Almost full": "Casi lleno",
    "No projects yet": "Aún no hay proyectos",
    "Projects keep your themes and screens together.":
      "Los proyectos guardan juntos tus temas y pantallas.",
    Text: "Texto",
    "Scheduled maintenance": "Mantenimiento programado",
    "The service will be read-only on Sunday from 02:00 to 03:00 UTC.":
      "El servicio será de solo lectura el domingo de 02:00 a 03:00 UTC.",
    "Changes saved": "Cambios guardados",
    "Your trial ends in 3 days": "Tu prueba termina en 3 días",
    "Add a payment method to keep your projects.":
      "Agrega un método de pago para conservar tus proyectos.",
    "Payment failed": "El pago falló",
    "Your card was declined. Try another card or contact your bank.":
      "Tu tarjeta fue rechazada. Prueba con otra tarjeta o contacta a tu banco.",
    "You can reorder columns by dragging their headers.":
      "Puedes reordenar las columnas arrastrando sus encabezados.",
    "Read-only": "Solo lectura",
    "You are viewing an archived version.": "Estás viendo una versión archivada.",
    "Unsaved changes": "Cambios sin guardar",
    "Your last edits are only on this device. ":
      "Tus últimos cambios solo están en este dispositivo. ",
    "Save now": "Guardar ahora",
    Dismiss: "Cerrar",
    Draft: "Borrador",
    Paid: "Pagado",
    "Expires soon": "Vence pronto",
    Failed: "Falló",
    New: "Nuevo",
    Verified: "Verificado",
    "3 new": "3 nuevos",
    "I accept the terms": "Acepto los términos",
    "Send me the weekly summary": "Envíame el resumen semanal",
    "Only on this device.": "Solo en este dispositivo.",
    "Select all": "Seleccionar todo",
    "Accept the terms to continue.": "Acepta los términos para continuar.",
    "Synced with the server": "Sincronizado con el servidor",
    "Show archived": "Mostrar archivados",
    Esc: "Esc",
    Ctrl: "Ctrl",
    " + ": " + ",
    K: "K",
    Enter: "Intro",
    "↵": "↵",
    Mexico: "México",
    "Choose a country": "Elige un país",
    Antarctica: "Antártida",
    Other: "Otro",
    "Uploading photos": "Subiendo fotos",
    "Importing contacts": "Importando contactos",
    "3 of 12 files": "3 de 12 archivos",
    "Preparing the export": "Preparando la exportación",
    Backup: "Copia de seguridad",
    Storage: "Almacenamiento",
    "9.6 of 10 GB": "9,6 de 10 GB",
    Syncing: "Sincronizando",
    "Standard rates apply.": "Se aplican las tarifas normales.",
    "Text message": "Mensaje de texto",
    "Phone call": "Llamada",
    "Align left": "Alinear a la izquierda",
    Basic: "Básico",
    Pro: "Pro",
    Team: "Equipo",
    Size: "Tamaño",
    Small: "Pequeño",
    Medium: "Mediano",
    Large: "Grande",
    Shipping: "Envío",
    "Prices include taxes.": "Los precios incluyen impuestos.",
    "3 to 5 days, free.": "De 3 a 5 días, gratis.",
    Standard: "Estándar",
    "Next day, 9 €.": "Al día siguiente, 9 €.",
    Express: "Exprés",
    "How should we contact you?": "¿Cómo te contactamos?",
    "Choose how we should contact you.": "Elige cómo te contactamos.",
    Phone: "Teléfono",
    Region: "Región",
    Europe: "Europa",
    "United States": "Estados Unidos",
    Density: "Densidad",
    Comfortable: "Cómoda",
    Compact: "Compacta",
    Dense: "Densa",
    Country: "País",
    Argentina: "Argentina",
    Chile: "Chile",
    Spain: "España",
    "Time zone": "Zona horaria",
    "Reminders are sent in this time zone.": "Los recordatorios se envían en esta zona horaria.",
    "Bogotá (UTC−5)": "Bogotá (UTC−5)",
    "Mexico City (UTC−6)": "Ciudad de México (UTC−6)",
    "Madrid (UTC+1)": "Madrid (UTC+1)",
    Role: "Rol",
    "Choose a role to continue.": "Elige un rol para continuar.",
    "Choose a role": "Elige un rol",
    Viewer: "Lector",
    Editor: "Editor",
    Admin: "Administrador",
    "Sort by": "Ordenar por",
    "Most recent": "Más recientes",
    Name: "Nombre",
    Language: "Idioma",
    English: "English",
    Español: "Español",
    "Loading comments": "Cargando comentarios",
    Notifications: "Notificaciones",
    "Automatic updates": "Actualizaciones automáticas",
    "Uses mobile data when there is no Wi-Fi.": "Usa datos móviles cuando no hay wifi.",
    "Sync over mobile data": "Sincronizar con datos móviles",
    "Location history": "Historial de ubicaciones",
    "Compact rows": "Filas compactas",
    "Airplane mode": "Modo avión",
    Breadcrumb: "Ruta de navegación",
    Home: "Inicio",
    Projects: "Proyectos",
    "Design system": "Sistema de diseño",
    Docs: "Documentación",
    Tokens: "Tokens",
    "Ruta de navegación": "Ruta de navegación",
    Inicio: "Inicio",
    Ajustes: "Ajustes",
    Facturación: "Facturación",
    "Platform and infrastructure team": "Equipo de plataforma e infraestructura",
    Runbooks: "Guías operativas",
    "Recovering a database from the nightly snapshot":
      "Recuperación de una base de datos desde la copia nocturna",
    "Your trial ends in 12 days.": "Tu prueba termina en 12 días.",
    "Choose a plan": "Elige un plan",
    "12.4 GB of 20 GB used.": "12,4 GB de 20 GB usados.",
    "The project, its deploys and its logs are removed for good.":
      "El proyecto, sus despliegues y sus registros se eliminan para siempre.",
    "Release 0.2": "Versión 0.2",
    "Navigation, layout and text components.": "Componentes de navegación, disposición y texto.",
    "Rename project": "Renombrar proyecto",
    "The new name shows everywhere the project appears.":
      "El nombre nuevo aparece en todos los lugares del proyecto.",
    "Save name": "Guardar nombre",
    "Delete this project?": "¿Eliminar este proyecto?",
    "Its pages and files are deleted for everyone. This cannot be undone.":
      "Sus páginas y archivos se eliminan para todos. Esto no se puede deshacer.",
    "What changed": "Qué cambió",
    "Menus open next to their button and stay on screen near the edges. Dialogs keep their header and actions in place while the content scrolls. Tooltips wait a moment before they appear and stay while the pointer moves onto them.":
      "Los menús se abren junto a su botón y permanecen en pantalla cerca de los bordes. Los diálogos mantienen su encabezado y acciones fijas mientras el contenido se desplaza. Las descripciones emergentes esperan un momento antes de mostrarse y siguen visibles cuando el puntero pasa sobre ellas.",
    "Share link": "Compartir enlace",
    "Anyone with the link can view this page.":
      "Cualquier persona con el enlace puede ver esta página.",
    "Find in page": "Buscar en la página",
    "The page stays usable while this panel is open.":
      "La página sigue utilizable mientras este panel está abierto.",
    Save: "Guardar",
    Web: "Web",
    "3 deploys today.": "3 despliegues hoy.",
    API: "API",
    "Healthy.": "Saludable.",
    Worker: "Trabajador",
    "Paused.": "En pausa.",
    Seats: "Asientos",
    Renews: "Renovación",
    Mon: "Lun",
    Tue: "Mar",
    Wed: "Mié",
    Thu: "Jue",
    Billing: "Facturación",
    "Invoices go to the owner.": "Las facturas llegan al propietario.",
    "Paid monthly by card.": "Pago mensual con tarjeta.",
    "Recent activity": "Actividad reciente",
    Members: "Miembros",
    "Ship calmly": "Despliega con calma",
    "All checks passed": "Todas las revisiones pasaron",
    Documentation: "Documentación",
    "(opens in a new tab)": "(se abre en una pestaña nueva)",
    "ARIA Authoring Practices": "Guía de prácticas ARIA",
    "(se abre en una pestaña nueva)": "(se abre en una pestaña nueva)",
    "MDN en español": "MDN en español",
    "Write to support": "Escribir a soporte",
    Actions: "Acciones",
    Rename: "Renombrar",
    "Move to team": "Mover al equipo",
    Delete: "Eliminar",
    "More actions": "Más acciones",
    Open: "Abrir",
    "Open in a new view": "Abrir en una vista nueva",
    "Copy link": "Copiar enlace",
    View: "Vista",
    "Show grid": "Mostrar cuadrícula",
    "Show rulers": "Mostrar reglas",
    "Fit to screen": "Ajustar a la pantalla",
    "Actual size": "Tamaño real",
    Sort: "Ordenar",
    "Date modified": "Fecha de modificación",
    "Storage details": "Detalles de almacenamiento",
    "Files use 2.4 GB of 10 GB. Deleted files count until the trash is emptied.":
      "Los archivos usan 2,4 GB de 10 GB. Los archivos eliminados cuentan hasta vaciar la papelera.",
    Share: "Compartir",
    "Anyone with the link can view.": "Cualquier persona con el enlace puede ver.",
    "About this chart": "Sobre este gráfico",
    "Sessions are counted once per visitor and day.":
      "Las sesiones se cuentan una vez por visitante y día.",
    "Saved 2 minutes ago. Only you can see drafts.":
      "Guardado hace 2 minutos. Solo tú puedes ver los borradores.",
    "People who can edit this project.": "Personas que pueden editar este proyecto.",
    Profile: "Perfil",
    "Shown to people in your team.": "Se muestra a las personas de tu equipo.",
    "Change photo": "Cambiar foto",
    Remove: "Quitar",
    Search: "Buscar",
    Main: "Principal",
    Settings: "Ajustes",
    Overview: "Resumen",
    "Three people.": "Tres personas.",
    Archive: "Archivo",
    "Account settings": "Ajustes de cuenta",
    "Your name and photo.": "Tu nombre y tu foto.",
    Security: "Seguridad",
    "Password and two-step sign-in.": "Contraseña e inicio de sesión en dos pasos.",
    "Plan, invoices and payment.": "Plan, facturas y pago.",
    "Report period": "Periodo del informe",
    Week: "Semana",
    Month: "Mes",
    Year: "Año",
    Project: "Proyecto",
    Deploys: "Despliegues",
    Logs: "Registros",
    Reports: "Informes",
    Traffic: "Tráfico",
    Revenue: "Ingresos",
    Preferences: "Preferencias",
    General: "General",
    "Language and region.": "Idioma y región.",
    "Email and push.": "Correo y notificaciones push.",
    Privacy: "Privacidad",
    "Who can see your profile.": "Quién puede ver tu perfil.",
    "Code sample": "Ejemplo de código",
    React: "React",
    HTML: "HTML",
    "Tokens hold every decision of the theme: color, space, type and motion.":
      "Los tokens guardan cada decisión del tema: color, espacio, tipografía y movimiento.",
    "Shown under the title of a setting.": "Se muestra debajo del título de un ajuste.",
    "Updated 5 minutes ago": "Actualizado hace 5 minutos",
    "The file is larger than 10 MB.": "El archivo pesa más de 10 MB.",
    Saved: "Guardado",
    "Read the ": "Lee la ",
    "token reference": "referencia de tokens",
    " before you change a theme.": " antes de cambiar un tema.",
    "This cannot be undone.": "Esto no se puede deshacer.",
    "Copy link (Ctrl+C)": "Copiar enlace (Ctrl+C)",
    "Visible to everyone in the team": "Visible para todo el equipo",
    "Add a page to export": "Agrega una página para exportar",
    Export: "Exportar",
  },
  options: {
    tone: "Tono",
    title: "Título",
    icon: "Ícono",
    live: "Anuncio",
    dismissible: "Se puede cerrar",
    dismissLabel: "Nombre de Cerrar",
    name: "Nombre",
    src: "Imagen",
    size: "Tamaño",
    shape: "Forma",
    decorative: "Decorativo",
    locale: "Idioma del texto",
    variant: "Variante",
    as: "Elemento",
    href: "Enlace",
    type: "Tipo",
    disabled: "Deshabilitado",
    focusableWhenDisabled: "Enfocable al deshabilitar",
    loading: "Cargando",
    loadingLabel: "Nombre al cargar",
    pressed: "Activado",
    fullWidth: "A todo el ancho",
    checked: "Marcado",
    indeterminate: "Indeterminado",
    description: "Descripción",
    error: "Error",
    invalid: "Inválido",
    required: "Obligatorio",
    label: "Etiqueta",
    placeholder: "Texto de ejemplo",
    value: "Valor",
    multiline: "Varias líneas",
    rows: "Filas",
    readOnly: "Solo lectura",
    errorMessage: "Mensaje de error",
    necessityIndicator: "Marca de obligatorio u opcional",
    optionalLabel: "Texto de opcional",
    requiredLabel: "Texto de obligatorio",
    maxLength: "Largo máximo",
    counterLabel: "Texto del contador",
    counterOverLabel: "Texto del contador excedido",
    prefix: "Prefijo",
    suffix: "Sufijo",
    startIcon: "Ícono inicial",
    clearable: "Se puede borrar",
    clearLabel: "Nombre de Borrar",
    revealable: "Se puede mostrar",
    revealLabel: "Nombre de Mostrar",
    autocomplete: "Autocompletar",
    inputMode: "Teclado",
    validationTiming: "Cuándo validar",
    max: "Máximo",
    valueText: "Valor en palabras",
    showValue: "Mostrar el valor",
    legend: "Leyenda",
    orientation: "Orientación",
    selected: "Seleccionada",
    lines: "Líneas",
    direction: "Dirección",
    gap: "Espacio",
    align: "Alineación",
    justify: "Distribución",
    wrap: "Pasar a otra línea",
    action: "Destino del formulario",
    method: "Método",
    titleLevel: "Nivel del título",
    level: "Nivel",
    weight: "Grosor",
    columns: "Columnas",
    minColumnWidth: "Ancho mínimo de columna",
    underline: "Subrayado",
    external: "Externo",
    current: "Actual",
    separator: "Separador",
    activation: "Activación",
    selectedIndex: "Pestaña elegida",
  },
};

export const COMPONENT_WORDS: Record<WordsLang, ComponentWords> = { en, es };

/** Passthrough attributes that people read or hear. */
export const TEXT_ATTRIBUTES = ["aria-label", "title", "placeholder", "alt"] as const;

/** An option's name in words: the dictionary's, or the name itself spelled out. */
export function optionLabel(key: string, words: ComponentWords): string {
  const own = words.options[key];
  if (own) return own;
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function componentTitle(spec: ComponentSpec, words: ComponentWords): string {
  return words.components[spec.name]?.title ?? spec.title;
}

export function exampleTitle(spec: ComponentSpec, id: string, words: ComponentWords): string {
  return (
    words.components[spec.name]?.examples[id] ??
    spec.examples.find((example) => example.id === id)?.title ??
    id
  );
}

/** Whether a prop holds text for people: an i18n option or a readable attribute. */
export function isTextProp(spec: ComponentSpec, key: string): boolean {
  return (
    spec.options[key]?.i18n === true ||
    (spec.passthrough.includes(key) && (TEXT_ATTRIBUTES as readonly string[]).includes(key))
  );
}

/** Defaults of options that people read, such as a field's "(optional)", by option name. */
export function textDefaults(spec: ComponentSpec): [string, string][] {
  return Object.entries(spec.options).flatMap(([key, option]) =>
    option.i18n && typeof option.default === "string"
      ? [[key, option.default] as [string, string]]
      : [],
  );
}

/** Every piece of text in a tree that people read: text children and text props. */
export function textsOf(node: DocumentNode, specs: ReadonlyMap<string, ComponentSpec>): string[] {
  if (typeof node === "string") return [node];
  const spec = specs.get(node.component);
  const own = Object.entries(node.props ?? {}).flatMap(([key, value]) =>
    spec && typeof value === "string" && isTextProp(spec, key) ? [value] : [],
  );
  return [...own, ...(node.children ?? []).flatMap((child) => textsOf(child, specs))];
}

/** The tree with its text in the dictionary's language; unknown text stays as it is. */
export function translateTree(
  node: ComponentNode,
  specs: ReadonlyMap<string, ComponentSpec>,
  words: ComponentWords,
): ComponentNode {
  const say = (text: string) => words.text[text] ?? text;
  const spec = specs.get(node.component);
  const props: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(node.props ?? {})) {
    props[key] = spec && typeof value === "string" && isTextProp(spec, key) ? say(value) : value;
  }
  // A default in English, such as "(optional)", is written out in the dictionary's language.
  for (const [key, text] of spec ? textDefaults(spec) : []) {
    if (props[key] === undefined && words.text[text]) props[key] = say(text);
  }
  const children = (node.children ?? []).map((child) =>
    typeof child === "string" ? say(child) : translateTree(child, specs, words),
  );
  return {
    component: node.component,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    ...(node.children ? { children } : {}),
  };
}
