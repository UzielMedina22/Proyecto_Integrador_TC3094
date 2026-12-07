// Formatea una fecha ISO (YYYY-MM-DDTHH:MM...) a "DD/MM/AAAA a las HH:MM".
export function formatDate(dateString?: string) {
    if (!dateString || dateString.trim() == "") return "DD/MM/AAAA";

    const time = dateString.split("T")[1].substring(0,5);
    const year = dateString.substring(0,4);
    const month = dateString.substring(5,7);
    const day = dateString.substring(8,10);

    return `${day}/${month}/${year} a las ${time}`;
}