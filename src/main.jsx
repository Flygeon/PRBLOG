import { render } from 'preact';
import { App } from './App.jsx';
import './styles/design-system.css';
import './styles/layout.css';
import './styles/friends.css';
import './styles/archive.css';
import './styles/tags.css';
import './styles/toc.css';

render(<App />, document.getElementById('app'));
