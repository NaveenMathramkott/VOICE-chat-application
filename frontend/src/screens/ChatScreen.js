import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { Send, ArrowLeft, Mic, Share2, MoreVertical } from 'lucide-react-native';
import useAuthStore from '../store/authStore';
import socketService from '../services/socketService';
import axios from 'axios';
import { API_URL } from '../config/api.config';

const ChatScreen = ({ route, navigation }) => {
  const { chatId, chatName } = route.params;
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const flatListRef = useRef(null);

  useEffect(() => {
    // Join chat room
    socketService.joinChat(chatId);

    // Fetch message history
    const fetchMessages = async () => {
      try {
        const response = await axios.get(`${API_URL}/messages/${chatId}`);
        setMessages(response.data.data.docs.reverse()); 
      } catch (error) {
        console.error('Failed to fetch messages:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMessages();

    // Socket listeners
    socketService.on('receive_message', (data) => {
      if (data.chatId === chatId) {
        setMessages((prev) => [...prev, data.message]);
      }
    });

    socketService.on('typing', (data) => {
      if (data.chatId === chatId && data.userId !== user._id) {
        setIsTyping(true);
      }
    });

    socketService.on('stop_typing', (data) => {
      if (data.chatId === chatId && data.userId !== user._id) {
        setIsTyping(false);
      }
    });

    return () => {
      socketService.leaveChat(chatId);
      socketService.off('receive_message');
      socketService.off('typing');
      socketService.off('stop_typing');
    };
  }, [chatId]);

  const handleSend = () => {
    if (!inputText.trim()) return;

    const messageData = {
      chatId,
      content: inputText,
      messageType: 'text',
    };

    socketService.sendMessage(messageData);
    setInputText('');
    socketService.sendTypingStatus(chatId, false);
  };

  const renderMessage = ({ item }) => {
    const isMine = item.sender === user._id || item.sender?._id === user._id;

    return (
      <View style={[styles.messageBubble, isMine ? styles.myMessage : styles.theirMessage]}>
        {!isMine && (
          <Text style={styles.senderName}>{item.sender?.username || 'User'}</Text>
        )}
        <Text style={[styles.messageText, isMine ? styles.myMessageText : styles.theirMessageText]}>
          {item.content}
        </Text>
        <Text style={[styles.messageTime, isMine ? styles.myMessageTime : styles.theirMessageTime]}>
          {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <ArrowLeft size={24} color="#000" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.chatTitle}>{chatName}</Text>
          {isTyping && <Text style={styles.typingIndicator}>typing...</Text>}
        </View>
        <TouchableOpacity style={styles.headerBtn}>
          <Mic size={24} color="#007AFF" /> 
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerBtn}>
          <MoreVertical size={24} color="#000" />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <View style={styles.content}>
        {isLoading ? (
          <ActivityIndicator size="large" color="#007AFF" style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          />
        )}
      </View>

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.inputArea}>
          <TouchableOpacity style={styles.attachBtn}>
            <Share2 size={24} color="#666" />
          </TouchableOpacity>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              value={inputText}
              onChangeText={(text) => {
                setInputText(text);
                socketService.sendTypingStatus(chatId, text.length > 0);
              }}
              multiline
            />
          </View>
          <TouchableOpacity 
            style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!inputText.trim()}
          >
            <Send size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  headerBtn: {
    padding: 8,
  },
  headerInfo: {
    flex: 1,
    marginLeft: 10,
  },
  chatTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  typingIndicator: {
    fontSize: 12,
    color: '#007AFF',
    marginTop: 2,
  },
  content: {
    flex: 1,
    backgroundColor: '#f9f9f9',
  },
  messageList: {
    padding: 15,
    paddingBottom: 20,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 18,
    marginBottom: 10,
  },
  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#007AFF',
    borderBottomRightRadius: 4,
  },
  theirMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#E9E9EB',
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 16,
  },
  myMessageText: {
    color: '#fff',
  },
  theirMessageText: {
    color: '#000',
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  myMessageTime: {
    color: 'rgba(255,255,255,0.7)',
  },
  theirMessageTime: {
    color: '#999',
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  inputContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 8,
    maxHeight: 100,
  },
  textInput: {
    fontSize: 16,
    color: '#000',
  },
  attachBtn: {
    padding: 10,
  },
  sendBtn: {
    backgroundColor: '#007AFF',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  sendBtnDisabled: {
    backgroundColor: '#ccc',
  },
});

export default ChatScreen;
