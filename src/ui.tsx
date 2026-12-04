import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { Text } from '../components/ui/text';
import { labelText } from './domain';

export function Title({children}:{children:ReactNode}) {
  return <Text accessibilityRole="header" className="mb-3 text-3xl font-bold tracking-tight">{children}</Text>;
}
export function Panel({children}:{children:ReactNode}) {
  return <View className="gap-4 rounded-2xl border border-line bg-panel p-5 md:p-6">{children}</View>;
}
export function Button({title,onPress,disabled=false,primary=false}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    className={`self-start rounded-lg border px-4 py-2.5 ${primary?'border-accent bg-accent':'border-line bg-panel'} ${disabled?'opacity-50':''}`}>
    <Text className={primary?'font-semibold text-accent-ink':'font-semibold'}>{title}</Text>
  </Pressable>;
}
export function Field({label,value,onChange,placeholder,secure=false,multiline=false}:{label:string;value:string;onChange:(value:string)=>void;placeholder?:string;secure?:boolean;multiline?:boolean}) {
  return <View className="gap-1.5">
    <Text className="text-sm font-semibold">{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder}
      placeholderTextColor="#65766e" secureTextEntry={secure} autoCapitalize="none" multiline={multiline}
      className="min-h-11 rounded-lg border border-line bg-background px-3 py-2.5 text-base text-foreground" />
  </View>;
}
export function Choices({label,options,value,onChange}:{label:string;options:readonly (string|{id:string;name:string})[];value:string;onChange:(s:string)=>void}) {
  return <View className="gap-2">
    <Text className="text-sm font-semibold">{label}</Text>
    <View className="flex-row flex-wrap gap-2">{options.map(option=>{
      const id=typeof option==='string'?option:option.id;
      const name=typeof option==='string'?labelText(option):option.name;
      return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected:id===value}} onPress={()=>onChange(id)}
        className={`rounded-full border px-3 py-2 ${id===value?'border-accent bg-accent':'border-line bg-panel'}`}>
        <Text className={id===value?'text-sm font-semibold text-accent-ink':'text-sm text-muted-foreground'}>{name}</Text>
      </Pressable>;
    })}</View>
  </View>;
}
export function Feedback({error,busy=false}:{error?:unknown;busy?:boolean}) {
  const message = error && typeof error==='object' && 'message' in error ? String(error.message) : error ? String(error) : '';
  return <>{busy && <ActivityIndicator accessibilityLabel="Loading" color="#43866a"/>}
    {!!message && <Text accessibilityRole="alert" className="text-sm text-danger">{message}</Text>}</>;
}
