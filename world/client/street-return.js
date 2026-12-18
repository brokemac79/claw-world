import {places} from './atlas.js'

// Only a public atlas index travels between pages, never a plot, account or return URL.
const city=new URLSearchParams(location.search).get('city')
export const street=places.flatMap(country=>country.towns).find(t=>String(t.key)===city)
export const back=street?'/#street-'+street.key:'/'
for(const link of document.querySelectorAll('.street-return a, .street-link')){
 link.href=back
 if(street)link.textContent='← '+street.name+' street'
}
