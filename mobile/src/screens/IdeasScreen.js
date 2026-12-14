import React from 'react';
import { View } from 'react-native';
import NativeHeader from '../components/NativeHeader';
import { NewPlanButton } from '../components/IdeasList';
import ProjectsScreen from './ProjectsScreen';
import { COLORS } from '../utils/config';

export default function IdeasScreen({ navigation }) {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
      <NativeHeader title="Ideas" backgroundColor={COLORS.surface}
        titleRowStyle={{ marginBottom: 0 }} style={{ paddingHorizontal: 20, paddingBottom: 4 }}
        rightElement={<NewPlanButton navigation={navigation} />} />
      <ProjectsScreen navigation={navigation} route={{}} embedded />
    </View>
  );
}
