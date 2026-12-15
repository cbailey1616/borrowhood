import React from 'react';
import { UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import { ThemedAlert } from '../../src/components/ThemedAlert';
import {BottomTabBarHeightContext} from '@react-navigation/bottom-tabs';
import {render,fireEvent,waitFor,act} from '@testing-library/react-native';
import api from '../../src/services/api';
import ProjectsScreen from '../../src/screens/ProjectsScreen';
import IdeasScreen from '../../src/screens/IdeasScreen';
import {projectItemState,projectProgress} from '../../src/utils/projectProgress';
jest.mock('react-native-gesture-handler/ReanimatedSwipeable',()=>require('react').forwardRef(({children,renderRightActions},ref)=><>{children}{renderRightActions?.()}</>));
jest.mock('../../src/context/AuthContext',()=>({useAuth:()=>({user:{id:'me'}})}));
jest.mock('../../src/context/ErrorContext',()=>({useError:()=>({showError:jest.fn()})}));
const navigation={navigate:jest.fn(),push:jest.fn(),replace:jest.fn(),goBack:jest.fn(),addListener:jest.fn(()=>jest.fn())};
const item={id:'slot',label:'Folding table',icon:'basket',owned:false,matches:[{id:'table',title:'Folding table nearby'}]};
beforeEach(()=>{jest.clearAllMocks();api.getProjectIdeas.mockResolvedValue([{id:'party',name:'Backyard party',description:'Tables and chairs',icon:'project-party',items:[item]}]);api.getProjects.mockResolvedValue([]);api.getProject.mockResolvedValue({id:'project',name:'Backyard party',items:[item]});});
it('opens an idea as a preview without saving it',async()=>{const s=render(<ProjectsScreen route={{}} navigation={navigation}/>);await s.findByText('Backyard party');fireEvent.press(s.getByLabelText('View Backyard party'));expect(navigation.push).toHaveBeenCalledWith('Projects',{templateId:'party'});expect(api.createProject).not.toHaveBeenCalled();});
it('opens a real listing with its project slot without sending a request',async()=>{const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);expect(await s.findByText('1 nearby')).toBeTruthy();fireEvent.press(await s.findByLabelText('Find Folding table'));fireEvent.press(await s.findByText('Folding table nearby'));await waitFor(()=>expect(navigation.navigate).toHaveBeenCalledWith('ListingDetail',{id:'table',projectId:'project',projectItemId:'slot'}));expect(api.createTransaction).not.toHaveBeenCalled();});
it('marks an owned item and refreshes its server state',async()=>{const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);fireEvent.press(await s.findByLabelText('I have Folding table'));await waitFor(()=>expect(api.updateProjectItem).toHaveBeenCalledWith('project','slot',{owned:true}));});
it('does not count pending, cancelled or returned requests as ready',()=>{const rows=['pending','approved','picked_up','cancelled','returned'].map(transactionStatus=>({transactionId:'t',transactionStatus}));expect(projectProgress(rows)).toEqual({covered:2,waiting:1,total:5});expect(projectItemState(rows[4]).label).toBe('Returned');});
it('shows an approved reserved leaf blower as ready for pickup instead of unavailable',async()=>{
 api.getProject.mockResolvedValue({id:'project',name:'Garden or yard overhaul',items:[{...item,label:'Leaf blower',matches:[],nearbyCount:0,transactionId:'blower-borrow',transactionStatus:'approved'}]});
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 expect(await s.findByText('Waiting for pickup')).toBeTruthy();
 expect(s.getByText('1 item ready')).toBeTruthy();
 expect(s.queryByText('No nearby items yet')).toBeNull();
 expect(s.queryByText('Ask neighbors')).toBeNull();
 fireEvent.press(s.getByLabelText('View exchange for Leaf blower'));
 expect(navigation.navigate).toHaveBeenCalledWith('TransactionDetail',{id:'blower-borrow'});
});
it('offers recovery for a failed load',async()=>{api.getProject.mockRejectedValueOnce(new Error('offline'));const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);fireEvent.press(await s.findByText('Try again'));expect(await s.findByText('Folding table')).toBeTruthy();});

it('counts every item on the user’s checklist',()=>{expect(projectProgress([{owned:true},{owned:false},{optional:true,owned:false}])).toEqual({covered:1,waiting:0,total:3});});
it('saves a preview only after explicit saving and keeps its edits',async()=>{api.createProject.mockResolvedValue({id:'new'});const s=render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation}/>);fireEvent.press(await s.findByLabelText('I have Folding table'));expect(api.updateProjectItem).not.toHaveBeenCalled();fireEvent.press(s.getByText('Save plan'));await waitFor(()=>expect(api.createProject).toHaveBeenCalledWith({templateId:'party',items:[{label:'Folding table',owned:true}]}));await waitFor(()=>expect(navigation.replace).toHaveBeenCalledWith('Projects',{id:'new'}));});
it('removes the last checklist item and shows an empty editable list',async()=>{const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);fireEvent.press(await s.findByLabelText('Edit checklist'));api.getProject.mockResolvedValue({id:'project',name:'Backyard party',items:[]});fireEvent.press(s.getByLabelText('Remove Folding table'));await waitFor(()=>expect(api.deleteProjectItem).toHaveBeenCalledWith('project','slot'));expect(await s.findByText('Add what you need for this plan.')).toBeTruthy();});
it('prefills Ask with the selected item and keeps its draft separate',async()=>{api.getProject.mockResolvedValue({id:'project',name:'Backyard party',items:[{...item,matches:[]}]});const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);fireEvent.press(await s.findByText('Ask neighbors'));expect(navigation.navigate).toHaveBeenCalledWith('CreateRequest',{initialTitle:'Folding table',projectItemId:'slot'});});
it('lets a user create a named blank plan',async()=>{api.createProject.mockResolvedValue({id:'own'});const s=render(<ProjectsScreen route={{params:{custom:true}}} navigation={navigation}/>);fireEvent.changeText(await s.findByLabelText('Plan name'),'Build a garden bed');fireEvent.press(s.getByText('Save plan'));await waitFor(()=>expect(api.createProject).toHaveBeenCalledWith({templateId:'custom',name:'Build a garden bed',items:[]}));});

it('offers swipe removal for saved plans without creating or deleting anything on open',async()=>{
 api.getProjects.mockResolvedValue([{id:'saved',templateId:'party',name:'My party'}]);
 const s=render(<ProjectsScreen route={{}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Swipe remove My party'));
 expect(api.deleteProject).not.toHaveBeenCalled();
 api.getProjects.mockResolvedValue([]);
 fireEvent.press(await s.findByText('Remove plan'));
 await waitFor(()=>expect(api.deleteProject).toHaveBeenCalledWith('saved'));
});
it('keeps an active exchange intact when its checklist row is removed',async()=>{
 api.getProject.mockResolvedValue({id:'project',name:'Party',items:[{...item,transactionId:'exchange',transactionStatus:'pending'}]});
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Swipe remove Folding table'));
 expect(api.deleteProjectItem).not.toHaveBeenCalled();
 expect(await s.findByText(/Its request or exchange stays active/)).toBeTruthy();
 fireEvent.press(s.getByText('Remove from checklist'));
 await waitFor(()=>expect(api.deleteProjectItem).toHaveBeenCalledWith('project','slot'));
});
it('keeps Ideas between the woodland banner and measured bottom ribbon',async()=>{
 const s=render(<BottomTabBarHeightContext.Provider value={110}><IdeasScreen navigation={navigation}/></BottomTabBarHeightContext.Provider>);
 await s.findByText('Borrow nearby');
 expect(s.getByTestId('Woodland.artwork',{includeHiddenElements:true})).toBeTruthy();
 fireEvent.press(s.getByLabelText('New plan'));
 expect(navigation.push).toHaveBeenCalledWith('Projects',{custom:true});
 expect(s.getByTestId('Projects.scroll').props.contentContainerStyle.paddingBottom).toBe(134);
});
it('removes an item through its tap menu without swiping',async()=>{
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 fireEvent.press(await s.findByText('Remove item'));
 await waitFor(()=>expect(api.deleteProjectItem).toHaveBeenCalledWith('project','slot'));
});
it('edits a saved item through its tap menu',async()=>{
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 fireEvent.press(await s.findByText('Edit item'));
 fireEvent.changeText(await s.findByLabelText('Checklist item name'),'Picnic blanket');
 fireEvent.press(s.getByText('Save item'));
 await waitFor(()=>expect(api.updateProjectItem).toHaveBeenCalledWith('project','slot',{label:'Picnic blanket'}));
});
it('keeps preview item edits local until saving the plan',async()=>{
 const s=render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 fireEvent.press(await s.findByText('Edit item'));
 fireEvent.changeText(await s.findByLabelText('Checklist item name'),'Picnic blanket');
 fireEvent.press(s.getByText('Save item'));
 expect(await s.findByText('Picnic blanket')).toBeTruthy();
 expect(api.updateProjectItem).not.toHaveBeenCalled();
});
it('keeps linked exchanges intact and prevents relabeling their checklist slots',async()=>{
 api.getProject.mockResolvedValue({id:'project',name:'Party',items:[{...item,transactionId:'exchange',transactionStatus:'pending'}]});
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 expect(s.queryByText('Edit item')).toBeNull();
 expect(s.getByText(/Removing this item keeps its request or exchange active/)).toBeTruthy();
 fireEvent.press(s.getByText('Remove item'));
 expect(api.deleteProjectItem).not.toHaveBeenCalled();
 fireEvent.press(await s.findByText('Remove from checklist'));
 await waitFor(()=>expect(api.deleteProjectItem).toHaveBeenCalledWith('project','slot'));
 expect(api.updateProjectItem).not.toHaveBeenCalled();
});
it('carries an unsaved checklist into listing browsing without saving it',async()=>{
 const s=render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Find Folding table'));
 fireEvent.press(await s.findByText('Folding table nearby'));
 await waitFor(()=>expect(navigation.navigate).toHaveBeenCalledWith('ListingDetail',{id:'table',projectDraft:{templateId:'party',label:'Folding table',items:[{label:'Folding table',owned:false}]}}));
 expect(api.createProject).not.toHaveBeenCalled();
});
it('keeps unsaved checklist edits when returning from browsing',async()=>{
 const s=render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('I have Folding table'));
 await act(async()=>{await navigation.addListener.mock.calls.find(([name])=>name==='focus')[1]();});
 expect(await s.findByText('Already have it')).toBeTruthy();
 expect(api.createProject).not.toHaveBeenCalled();
});
it('refreshes a preview into its saved plan after requesting an item',async()=>{
 const s=render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation}/>);
 await s.findByText('Save plan');
 api.getProjects.mockResolvedValue([{id:'saved',templateId:'party',name:'Backyard party'}]);
 api.getProject.mockResolvedValue({id:'saved',templateId:'party',name:'Backyard party',items:[{...item,matches:[],nearbyCount:0,transactionId:'exchange',transactionStatus:'approved'}]});
 await act(async()=>{await navigation.addListener.mock.calls.find(([name])=>name==='focus')[1]();});
 expect(await s.findByText('Waiting for pickup')).toBeTruthy();
 expect(s.queryByText('Save plan')).toBeNull();
 expect(s.getByText('1 item ready')).toBeTruthy();
});
it('links an existing approved borrow and shows it as ready even with no nearby inventory',async()=>{
 api.getTransactions.mockResolvedValue([{id:'exchange',isBorrower:true,status:'approved',listing:{title:'Folding table'}}]);
 const s=render(<ProjectsScreen route={{params:{id:'project'}}} navigation={navigation}/>);
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 fireEvent.press(await s.findByText('Use an existing exchange'));
 api.getProject.mockResolvedValue({id:'project',name:'Party',items:[{...item,matches:[],nearbyCount:0,transactionId:'exchange',transactionStatus:'approved'}]});
 fireEvent.press(await s.findByText('Folding table · Waiting for pickup'));
 await waitFor(()=>expect(api.linkProjectExchange).toHaveBeenCalledWith('project','slot','exchange'));
 expect(await s.findByText('Waiting for pickup')).toBeTruthy();
 expect(s.queryByText('No nearby items yet')).toBeNull();
});
it('promotes an unsaved custom plan after linking without a stale preview overwriting it',async()=>{
 api.getTransactions.mockResolvedValue([{id:'exchange',isBorrower:true,status:'approved',listing:{title:'Folding table'}}]);
 api.createProject.mockResolvedValue({id:'saved'});
 let linked=false;
 api.getProject.mockImplementation(async()=>({id:'saved',templateId:'custom',name:'Dinner party',items:[{...item,matches:[],...(linked?{transactionId:'exchange',transactionStatus:'approved'}:{})}]}));
 api.linkProjectExchange.mockImplementation(async()=>{linked=true;});
 const s=render(<ProjectsScreen route={{params:{custom:true}}} navigation={navigation}/>);
 fireEvent.changeText(await s.findByLabelText('Plan name'),'Dinner party');
 fireEvent.changeText(await s.findByLabelText('Add a checklist item'),'Folding table');
 fireEvent.press(s.getByText('Add item'));
 fireEvent.press(await s.findByLabelText('Options for Folding table'));
 fireEvent.press(await s.findByText('Use an existing exchange'));
 fireEvent.press(await s.findByText('Folding table · Waiting for pickup'));
 expect(await s.findByText('Waiting for pickup')).toBeTruthy();
 await act(async()=>{});
 expect(s.getByText('Dinner party')).toBeTruthy();
 expect(s.getByText('1 item ready')).toBeTruthy();
 expect(s.queryByText('Save plan')).toBeNull();
 expect(api.linkProjectExchange).toHaveBeenCalledWith('saved','slot','exchange');
});
it('starts a custom plan with a visible item input and shows borrowing controls after saving',async()=>{
 const s=render(<ProjectsScreen route={{params:{custom:true}}} navigation={navigation}/>);
 expect(await s.findByText('New plan')).toBeTruthy();
 expect(s.getByLabelText('Add a checklist item')).toBeTruthy();
 expect(s.queryByLabelText('Edit checklist')).toBeNull();
 expect(s.getByLabelText('Save plan').props.accessibilityState.disabled).toBe(true);
 fireEvent.changeText(s.getByLabelText('Plan name'),'Cookout');
 fireEvent.changeText(s.getByLabelText('Add a checklist item'),'Cooler');
 fireEvent.press(s.getByText('Add item'));
 expect(await s.findByText('Cooler')).toBeTruthy();
 expect(s.queryByText('Ask neighbors')).toBeNull();
 expect(s.queryByText('No nearby items yet')).toBeNull();
 expect(s.queryByRole('progressbar')).toBeNull();
 api.getProject.mockResolvedValue({id:'saved',name:'Cookout',items:[{...item,label:'Cooler',matches:[]}]});
 s.rerender(<ProjectsScreen route={{params:{id:'saved'}}} navigation={navigation}/>);
 expect(await s.findByText('Ask neighbors')).toBeTruthy();
 expect(s.getByText('0 ready · 1 to find')).toBeTruthy();
});
it('saves the item being typed along with the rest of a custom checklist',async()=>{
 api.createProject.mockResolvedValue({id:'saved'});
 const s=render(<ProjectsScreen route={{params:{custom:true}}} navigation={navigation}/>);
 fireEvent.changeText(await s.findByLabelText('Plan name'),'Cookout');
 fireEvent.changeText(s.getByLabelText('Add a checklist item'),'Cooler');
 fireEvent.press(s.getByText('Save plan'));
 await waitFor(()=>expect(api.createProject).toHaveBeenCalledWith({templateId:'custom',name:'Cookout',items:[{label:'Cooler',owned:false}]}));
 await waitFor(()=>expect(navigation.replace).toHaveBeenCalledWith('Projects',{id:'saved'}));
});

it('names actual matches, prioritizes coverage over season and skips promotional copy', async () => {
  const unmatched = { label: 'Tent', matches: [] };
  api.getProjectIdeas.mockResolvedValue([
    { id: 'camp', name: 'Camping', description: 'An unforgettable trip', items: [item, unmatched] },
    { id: 'party', name: 'Cookout', items: [item] },
  ]);
  const s = render(<ProjectsScreen route={{}} navigation={navigation} />);
  await s.findByText('Borrow nearby');
  expect(s.getAllByLabelText(/^View /).map(row => row.props.accessibilityLabel)).toEqual(['View Cookout', 'View Camping']);
  expect(s.getByText('1 of 2 items nearby')).toBeTruthy();
  expect(s.queryByText(/Tent|An unforgettable trip/)).toBeNull();
  fireEvent.press(s.getByLabelText('New plan'));
  expect(navigation.push).toHaveBeenCalledWith('Projects', { custom: true });
});

it('shows unfinished plans first, hides duplicate ideas and makes older plans reachable', async () => {
  api.getProjects.mockResolvedValue([
    { id: 'done', name: 'Ready to go', progress: { covered: 2, total: 2, waiting: 0 } },
    { id: 'saved', name: 'My cookout', templateId: 'party', progress: { covered: 2, total: 4, waiting: 1 } },
    { id: 'old', name: 'Earlier plan' },
    { id: 'blank', name: 'Empty plan', progress: { covered: 0, total: 0, waiting: 0 } },
  ]);
  const s = render(<ProjectsScreen route={{}} navigation={navigation} />);
  expect(await s.findByText('2 ready · 1 waiting · 1 to find')).toBeTruthy();
  expect(s.queryByText('Backyard party')).toBeNull();
  expect(s.queryByText('Ready to go')).toBeNull();
  expect(s.getAllByText('No items yet')).toHaveLength(1);
  fireEvent.press(s.getByText('Show all 4 plans'));
  expect(await s.findByText('All 2 items ready')).toBeTruthy();
  fireEvent.press(s.getByLabelText('My cookout'));
  expect(navigation.push).toHaveBeenCalledWith('Projects', { id: 'saved' });
});

it('keeps saved plans accessible if nearby checklists fail', async () => {
  api.getProjects.mockResolvedValue([{ id: 'existing', name: 'My weekend' }]);
  api.getProjectIdeas.mockRejectedValueOnce(new Error('not available'));
  const s = render(<ProjectsScreen route={{}} navigation={navigation} />);
  expect(await s.findByText('My weekend')).toBeTruthy();
  fireEvent.press(s.getByText('Retry nearby checklists'));
  expect(await s.findByText('Backyard party')).toBeTruthy();
});

it('refreshes matches when returning to a preview without losing local items', async () => {
  const s = render(<ProjectsScreen route={{params:{templateId:'party'}}} navigation={navigation} />);
  await s.findByText('1 nearby');
  api.getProjectIdeas.mockResolvedValue([{ id:'party', name:'Party', items:[{...item,matches:[]}]}]);
  await act(async () => { await navigation.addListener.mock.calls.find(([event]) => event === 'focus')[1](); });
  expect(await s.findByText('Ask neighbors')).toBeTruthy();
  expect(s.queryByText('1 nearby')).toBeNull();
});

it('keeps Back reachable while a saved plan loads and if loading fails', async () => {
  let fail;
  api.getProject.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
  const s = render(<ProjectsScreen route={{params: {id: 'saved'}}} navigation={navigation} />);
  expect(s.getByLabelText('Back')).toBeTruthy();
  await act(async () => fail(new Error('offline')));
  expect(s.getByText('Try again')).toBeTruthy();
  fireEvent.press(s.getByLabelText('Back'));
  expect(navigation.goBack).toHaveBeenCalled();
});

it('lets a neighbor check off supplies while drafting and protects Back until discard', async () => {
  const dispatch = jest.fn();
  const alert = jest.spyOn(ThemedAlert, 'alert').mockImplementation(() => {});
  const s = render(<ProjectsScreen route={{params: {custom:true}}} navigation={{...navigation, dispatch}} />);
  await s.findByText('New plan');
  expect(usePreventRemove.mock.calls.at(-1)[0]).toBe(false);
  fireEvent.changeText(s.getByLabelText('Add a checklist item'), 'Chairs');
  fireEvent.press(s.getByText('Add item'));
  expect(s.getByText('Check off what you already have.')).toBeTruthy();
  fireEvent.press(s.getByLabelText('I have Chairs'));
  expect(s.getByLabelText('I have Chairs').props.accessibilityState.checked).toBe(true);
  const [guarded, onBack] = usePreventRemove.mock.calls.at(-1);
  expect(guarded).toBe(true);
  const action = {type: 'GO_BACK'};
  onBack({ data: { action } });
  expect(dispatch).not.toHaveBeenCalled();
  alert.mock.calls[0][2].find(button => button.style === 'destructive').onPress();
  expect(dispatch).toHaveBeenCalledWith(action);
  alert.mockRestore();
});

it('keeps the pending item and checked supplies while opening an existing plan and renaming the draft', async () => {
  const conflict = Object.assign(new Error('Name taken'), { code:'PLAN_NAME_TAKEN', projectId:'existing' });
  api.createProject.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict).mockResolvedValueOnce({id:'second'});
  const s = render(<ProjectsScreen route={{params: {custom:true}}} navigation={navigation} />);
  fireEvent.changeText(await s.findByLabelText('Plan name'), 'cookout');
  fireEvent.changeText(s.getByLabelText('Add a checklist item'), 'Chairs');
  fireEvent.press(s.getByText('Add item'));
  fireEvent.press(s.getByLabelText('I have Chairs'));
  fireEvent.changeText(s.getByLabelText('Add a checklist item'), 'Cooler');
  fireEvent.press(s.getByText('Save plan'));
  fireEvent.press(await s.findByText('Open existing'));
  await waitFor(() => expect(navigation.push).toHaveBeenCalledWith('Projects', {id:'existing'}));
  expect(navigation.replace).not.toHaveBeenCalled();
  await act(async () => { await navigation.addListener.mock.calls.find(([event]) => event === 'focus')[1](); });
  expect(s.getByLabelText('Add a checklist item').props.value).toBe('Cooler');
  fireEvent.press(s.getByText('Save plan'));
  fireEvent.press(await s.findByText('Rename new plan'));
  fireEvent.changeText(s.getByLabelText('Plan name'), 'Sunday cookout');
  fireEvent.press(s.getByText('Save plan'));
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('Projects', {id:'second'}));
  expect(api.createProject).toHaveBeenLastCalledWith({ templateId:'custom', name:'Sunday cookout',
    items:[{label:'Chairs', owned:true}, {label:'Cooler', owned:false}] });
  expect(usePreventRemove.mock.calls.at(-1)[0]).toBe(false);
});

it('offers one real local list and keeps remaining suggestions compact', async () => {
  api.getProjectIdeas.mockResolvedValue([
    {id:'camp', name:'Camping', items:[{label:'Tent', matches:[]}]},
    {id:'party', name:'Cookout', items:[item, {label:'Cooler', matches:[]}]},
  ]);
  const s = render(<ProjectsScreen route={{}} navigation={navigation} />);
  fireEvent.press(await s.findByText('See the 2-item list'));
  expect(s.getByText('Folding table')).toBeTruthy();
  expect(s.queryByText(/Cooler/)).toBeNull();
  expect(s.getByText('More checklists')).toBeTruthy();
  expect(navigation.push).toHaveBeenCalledWith('Projects', {templateId:'party'});
  expect(api.createProject).not.toHaveBeenCalled();
});

it('names the next uncovered item and never invents nearby inventory', async () => {
  api.getProjects.mockResolvedValue([{id:'saved', name:'Weekend', nextItem:'Cooler', progress:{total:2, covered:1, waiting:0}}]);
  api.getProjectIdeas.mockResolvedValue([{id:'camp', name:'Camping', items:[{label:'Tent', matches:[]}]}]);
  const s = render(<ProjectsScreen route={{}} navigation={navigation} />);
  expect(await s.findByText('Still need · Cooler')).toBeTruthy();
  expect(s.getByText('Browse checklists')).toBeTruthy();
  expect(s.queryByText('Borrow nearby')).toBeNull();
});

it.each([{listings: []}, {listings: item.matches}])('can revisit an active Wanted post with nearby matches $listings', async ({listings}) => {
  api.getProject.mockResolvedValue({id:'plan',name:'Cookout',items:[{...item, wantedRequestId:'wanted', matches:listings}]});
  const s = render(<ProjectsScreen route={{params:{id:'plan'}}} navigation={navigation} />);
  fireEvent.press(await s.findByText('Asked · View request'));
  expect(navigation.navigate).toHaveBeenCalledWith('RequestDetail', {id:'wanted'});
  expect(s.queryByText('Ask neighbors')).toBeNull();
  expect(s.getByText('0 ready · 1 waiting')).toBeTruthy();
  if (listings.length) expect(s.getByLabelText('Find Folding table')).toBeTruthy();
});
