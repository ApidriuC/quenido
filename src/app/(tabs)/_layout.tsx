import { Tabs } from 'expo-router';
import { tabMotion, useStill } from '../../presentation/components/motion';
import { TabBar } from '../../presentation/components/TabBar';
import { color } from '../../presentation/theme/theme';

export default function TabsLayout() {
  const still = useStill();
  return (
    <Tabs screenOptions={{ ...tabMotion(still), headerShown: false, sceneStyle: { backgroundColor: color.pink } }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="home" /><Tabs.Screen name="money" /><Tabs.Screen name="dates" /><Tabs.Screen name="goals" /><Tabs.Screen name="notes" />
    </Tabs>
  );
}
