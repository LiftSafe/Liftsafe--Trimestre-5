import { TextField, InputAdornment } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';

export default function SearchBar({ value, onChange, placeholder = 'Buscar...', ariaLabel, sx }) {
  return (
    <TextField
      size="small"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      // Semana 7 (accesibilidad): sin ariaLabel la caja no tenía nombre accesible
      // (el placeholder no es una etiqueta). Ahora usa el placeholder como nombre.
      slotProps={{ htmlInput: { 'aria-label': ariaLabel ?? placeholder }, input: {
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon />
          </InputAdornment>
        ),
      } }}
      sx={{ minWidth: 280, ...sx }}
    />
  );
}
