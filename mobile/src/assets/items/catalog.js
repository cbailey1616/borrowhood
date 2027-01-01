// Entries contain whole item names separated by "|" and a lazy SVG renderer.
// Keep the list shared by the resolver and the catalog integrity tests.
import pantry from './pantry';
import home from './home';
import workshop from './workshop';
import play from './play';
import tech from './tech';
import creative from './creative';
import harvest from './harvest';
import closet from './closet';
import household from './household';
import trades from './trades';
import recreation from './recreation';
import office from './office';
import studio from './studio';
import leisure from './leisure';
import living from './living';
import equipment from './equipment';
import devices from './devices';
import everyday from './everyday';
import market from './market';
import crafts from './crafts';
import festivities from './festivities';

export default [
  pantry, home, workshop, play, tech, creative,
  harvest, closet, household, trades, recreation, office, studio,
  leisure, living, equipment, devices, everyday, market, crafts, festivities,
];
