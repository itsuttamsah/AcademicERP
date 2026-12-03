import { ReactTransliterate } from 'react-transliterate';
import 'react-transliterate/dist/index.css';

const NepaliTransliterationInput = ({ value, onChange, placeholder, className, required }) => {
  return (
    <ReactTransliterate
      renderComponent={(props) => <input {...props} className={className} placeholder={placeholder} required={required} />}
      value={value}
      onChangeText={(text) => onChange(text)}
      lang="ne"
    />
  );
};

export default NepaliTransliterationInput;
