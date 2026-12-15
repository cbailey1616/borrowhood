import React from 'react';
import { View } from 'react-native';
import WoodlandHeader from '../components/WoodlandHeader';
import { NewPlanButton } from '../components/IdeasList';
import ProjectsScreen from './ProjectsScreen';
import { COLORS } from '../utils/config';

export default function IdeasScreen({ navigation }) {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
      <WoodlandHeader title="Ideas" backgroundColor={COLORS.surface}
        style={{ paddingHorizontal: 20, paddingBottom: 4 }}
        rightElement={<NewPlanButton navigation={navigation} onArtwork />} />
      <ProjectsScreen navigation={navigation} route={{}} embedded />
    </View>
  );
}
