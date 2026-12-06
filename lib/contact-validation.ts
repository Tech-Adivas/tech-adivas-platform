export function validPhone(value:string){const digits=value.replace(/\D/g,'');return /^\+?[0-9 ()-]{7,25}$/.test(value)&&digits.length>=7&&digits.length<=15;}
